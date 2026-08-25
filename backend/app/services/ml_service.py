import os
from typing import Optional

try:
    import joblib
except Exception:
    joblib = None

from sqlalchemy.orm import Session

from app.config import settings
from app.models.transaction import Transaction
from app.models.customer import Customer

_MODEL = None


def _load_model():
    global _MODEL
    if _MODEL is not None:
        return _MODEL
    path = settings.ML_MODEL_PATH
    if not path or not settings.ML_MODEL_ENABLED:
        return None
    if joblib is None:
        return None
    if not os.path.exists(path):
        return None
    try:
        _MODEL = joblib.load(path)
    except Exception:
        _MODEL = None
    return _MODEL


def get_ml_score(db: Session, tx: Transaction) -> float:
    """Return an ML-based score 0-100 for the transaction.

    If a serialized model is configured and loadable, uses its
    `predict_proba` or `predict` method. Otherwise falls back to a
    simple deterministic heuristic based on `rule_score`.
    """
    model = _load_model()
    if model is None:
        # fallback heuristic: scale rule_score and add small deterministic boost
        base = float(tx.rule_score or 0.0)
        score = min(100.0, base * 0.6 + 10.0)
        return round(score, 2)

    # Prepare feature vector - include an occupation-derived numeric score if available.
    # Occupation score: map known high-risk occupations to higher numeric values.
    occupation_score = 0.0
    try:
        sender = None
        if hasattr(tx, 'sender') and tx.sender:
            sender = tx.sender
        else:
            sender = db.query(Customer).filter(Customer.user_id == tx.sender_id).first()
        if sender and getattr(sender, 'occupation', None):
            occ = sender.occupation.lower()
            # simple mapping — extend as needed
            high_risk = ['money changer', 'cash courier', 'agent', 'hawala', 'money transfer']
            medium_risk = ['merchant', 'market vendor', 'small business']
            if any(k in occ for k in high_risk):
                occupation_score = 80.0
            elif any(k in occ for k in medium_risk):
                occupation_score = 50.0
            else:
                occupation_score = 10.0
    except Exception:
        occupation_score = 0.0

    # Prepare base feature vector
    features = [
        float(tx.amount or 0.0),
        float(tx.rule_score or 0.0),
        float(tx.behaviour_score or 0.0),
        float(tx.graph_score or 0.0),
    ]
    # If model expects occupation as an input feature, append it
    try:
        expected = getattr(model, 'n_features_in_', None)
        if expected and int(expected) == len(features) + 1:
            features = features + [float(occupation_score)]
    except Exception:
        pass
    X = [features]
    try:
        if hasattr(model, "predict_proba"):
            probs = model.predict_proba(X)
            # assume class 1 is fraud if two-column output
            p = probs[0][-1]
            return round(float(p) * 100.0, 2)
        else:
            p = model.predict(X)[0]
            # If prediction is binary 0/1, scale to 0/100
            return round(float(p) * 100.0, 2)
    except Exception:
        # On any error, fallback to heuristic
        base = float(tx.rule_score or 0.0)
        # include occupation_score in fallback heuristic
        score = min(100.0, base * 0.55 + float(occupation_score) * 0.15 + 10.0)
        return round(score, 2)
