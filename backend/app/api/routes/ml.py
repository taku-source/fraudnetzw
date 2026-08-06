import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db
from app.models.enums import UserRole
from app.core.deps import require_role
from app.services.ml_eval import train_model_from_data, save_model, load_model, compute_metrics, SKLEARN_AVAILABLE
from app.config import settings

router = APIRouter(prefix="/api/ml", tags=["Machine Learning"])

admin_only = require_role(UserRole.ADMINISTRATOR)


class TrainRequest(BaseModel):
    model_path: str
    test_size: float = 0.2
    random_state: int = 42


class TrainResponse(BaseModel):
    model_id: str
    model_path: str
    metrics: dict
    trained_at: datetime


class EvaluateResponse(BaseModel):
    model_path: Optional[str]
    metrics: dict
    loaded: bool


def _require_sklearn():
    if not SKLEARN_AVAILABLE:
        raise HTTPException(status_code=501, detail="scikit-learn is not installed on the server.")


@router.post("/train", response_model=TrainResponse)
def train_model(
    payload: TrainRequest,
    db: Session = Depends(get_db),
    _admin=Depends(admin_only),
):
    _require_sklearn()
    from app.models.transaction import Transaction
    from app.models.rule_evaluation import RuleEvaluation

    txs = db.query(Transaction).all()
    if not txs:
        raise HTTPException(status_code=400, detail="No transactions available for training.")

    features = []
    labels = []
    for tx in txs:
        rule_evals = db.query(RuleEvaluation).filter(RuleEvaluation.transaction_id == tx.transaction_id).all()
        rule_score = sum(ev.points_awarded for ev in rule_evals)
        features.append([
            float(tx.amount or 0.0),
            float(rule_score or 0.0),
            float(tx.behaviour_score or 0.0),
            float(tx.graph_score or 0.0),
        ])
        labels.append(1 if tx.status.value == "blocked" else 0)

    model, metrics = train_model_from_data(features, labels, test_size=payload.test_size, random_state=payload.random_state)
    save_model(model, payload.model_path)

    settings.ML_MODEL_PATH = payload.model_path
    settings.ML_MODEL_ENABLED = True

    return TrainResponse(
        model_id=str(uuid.uuid4()),
        model_path=payload.model_path,
        metrics=metrics,
        trained_at=datetime.utcnow(),
    )


@router.get("/evaluate", response_model=EvaluateResponse)
def evaluate_model(
    model_path: Optional[str] = None,
    db: Session = Depends(get_db),
    _admin=Depends(admin_only),
):
    _require_sklearn()
    path = model_path or settings.ML_MODEL_PATH
    if not path:
        raise HTTPException(status_code=400, detail="No model path configured.")

    model = load_model(path)
    if model is None:
        return EvaluateResponse(model_path=path, metrics={}, loaded=False)

    from app.models.transaction import Transaction
    from app.models.rule_evaluation import RuleEvaluation

    txs = db.query(Transaction).all()
    features = []
    labels = []
    for tx in txs:
        rule_evals = db.query(RuleEvaluation).filter(RuleEvaluation.transaction_id == tx.transaction_id).all()
        rule_score = sum(ev.points_awarded for ev in rule_evals)
        features.append([
            float(tx.amount or 0.0),
            float(rule_score or 0.0),
            float(tx.behaviour_score or 0.0),
            float(tx.graph_score or 0.0),
        ])
        labels.append(1 if tx.status.value == "blocked" else 0)

    y_pred = model.predict(features)
    y_prob = model.predict_proba(features)[:, 1] if hasattr(model, "predict_proba") else None
    metrics = compute_metrics(labels, y_pred, y_prob)

    return EvaluateResponse(model_path=path, metrics=metrics, loaded=True)


@router.get("/status")
def ml_status():
    return {
        "enabled": settings.ML_MODEL_ENABLED,
        "model_path": settings.ML_MODEL_PATH,
        "loaded": load_model(settings.ML_MODEL_PATH) is not None if settings.ML_MODEL_PATH else False,
    }
