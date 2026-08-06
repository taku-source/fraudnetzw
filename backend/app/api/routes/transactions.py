import csv
import io
import hashlib
import uuid
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transaction import Transaction
from app.models.enums import TransactionStatus, UserRole
from app.schemas.transaction import TransactionCreate, TransactionOut, TransactionDecisionOut
from app.services.transaction_service import process_new_transaction
from app.core.deps import require_role
from app.models.layer_evaluation import LayerEvaluation

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])

analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)


def _tx_dedupe_key(sender_id: uuid.UUID, receiver_id: uuid.UUID, amount: float, timestamp: datetime) -> str:
    raw = f"{sender_id}|{receiver_id}|{amount:.2f}|{timestamp.isoformat()}"
    return hashlib.sha256(raw.encode()).hexdigest()


@router.post("", response_model=TransactionDecisionOut, status_code=201)
def create_transaction(
    payload: TransactionCreate,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    """
    Ingests a transaction and runs it through Layer 1 (rule engine) immediately,
    returning the decision plus every rule evaluation for explainability.
    """
    tx = Transaction(**payload.model_dump())
    tx.timestamp = tx.timestamp or datetime.utcnow()

    existing = db.query(Transaction).filter(
        Transaction.sender_id == tx.sender_id,
        Transaction.receiver_id == tx.receiver_id,
        Transaction.amount == tx.amount,
        Transaction.timestamp >= tx.timestamp - timedelta(seconds=5),
        Transaction.timestamp <= tx.timestamp + timedelta(seconds=5),
    ).first()
    if existing:
        raise HTTPException(status_code=409, detail="Duplicate transaction detected.")

    tx, evaluations = process_new_transaction(db, tx)
    layers = db.query(LayerEvaluation).filter(LayerEvaluation.transaction_id == tx.transaction_id).all()
    return TransactionDecisionOut(transaction=tx, rule_evaluations=evaluations, layer_evaluations=layers)


def apply_transaction_filters(
    query,
    status_filter: Optional[TransactionStatus] = None,
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    risk_level: Optional[str] = None,
):
    if status_filter:
        query = query.filter(Transaction.status == status_filter)
    if sender_id:
        query = query.filter(Transaction.sender_id == sender_id)
    if receiver_id:
        query = query.filter(Transaction.receiver_id == receiver_id)
    if min_amount is not None:
        query = query.filter(Transaction.amount >= min_amount)
    if max_amount is not None:
        query = query.filter(Transaction.amount <= max_amount)
    if date_from:
        query = query.filter(Transaction.timestamp >= date_from)
    if date_to:
        query = query.filter(Transaction.timestamp <= date_to)
    if risk_level:
        risk_ranges = {
            "low": (0, 25),
            "medium": (26, 50),
            "high": (51, 80),
            "critical": (81, 100),
        }
        if risk_level in risk_ranges:
            low, high = risk_ranges[risk_level]
            query = query.filter(Transaction.final_score >= low, Transaction.final_score <= high)
    return query


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    status_filter: Optional[TransactionStatus] = Query(None, alias='status'),
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    risk_level: Optional[str] = Query(None, pattern="^(low|medium|high|critical)$"),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    query = apply_transaction_filters(
        db.query(Transaction),
        status_filter,
        sender_id,
        receiver_id,
        min_amount,
        max_amount,
        date_from,
        date_to,
        risk_level,
    )
    return query.order_by(Transaction.timestamp.desc()).all()


@router.post("/import-csv", status_code=201)
def import_transactions_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a CSV file.")

    try:
        content = file.file.read().decode('utf-8')
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV upload: {exc}")

    if not content.strip():
        raise HTTPException(status_code=400, detail="Empty CSV file is not allowed.")

    try:
        reader = csv.DictReader(io.StringIO(content))
        fieldnames = reader.fieldnames or []
        required_columns = {"sender_id", "receiver_id", "amount"}
        missing = required_columns - set(fieldnames)
        if missing:
            raise HTTPException(
                status_code=400,
                detail=f"CSV is missing required columns: {', '.join(sorted(missing))}",
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV format: {exc}")

    created_ids = []
    for row_number, row in enumerate(reader, start=1):
        try:
            sanitized = {
                'sender_id': row.get('sender_id', '').strip() or None,
                'receiver_id': row.get('receiver_id', '').strip() or None,
                'amount': float(row.get('amount', '0').strip() or 0),
                'currency': row.get('currency', 'USD').strip() or 'USD',
                'device_id': row.get('device_id', '').strip() or None,
                'ip_address': row.get('ip_address', '').strip() or None,
                'location': row.get('location', '').strip() or None,
            }
            payload = TransactionCreate.model_validate(sanitized)
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"CSV row {row_number} is invalid: {exc}",
            )

        transaction = Transaction(**payload.model_dump())
        transaction, _ = process_new_transaction(db, transaction)
        created_ids.append(transaction.transaction_id)

    return created_ids


@router.get("/export")
def export_transactions_csv(
    status_filter: Optional[TransactionStatus] = Query(None, alias='status'),
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    date_from: Optional[datetime] = Query(None),
    date_to: Optional[datetime] = Query(None),
    risk_level: Optional[str] = Query(None, pattern="^(low|medium|high|critical)$"),
    limit: int = Query(200, le=1000),
    offset: int = 0,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    query = apply_transaction_filters(
        db.query(Transaction),
        status_filter,
        sender_id,
        receiver_id,
        min_amount,
        max_amount,
        date_from,
        date_to,
        risk_level,
    )
    transactions = (
        query.order_by(Transaction.timestamp.desc()).offset(offset).limit(limit).all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        'transaction_id',
        'sender_id',
        'receiver_id',
        'amount',
        'currency',
        'timestamp',
        'device_id',
        'ip_address',
        'location',
        'status',
        'decision_reason',
    ])

    for tx in transactions:
        writer.writerow([
            tx.transaction_id,
            tx.sender_id,
            tx.receiver_id,
            tx.amount,
            tx.currency,
            tx.timestamp.isoformat(),
            tx.device_id,
            tx.ip_address,
            tx.location,
            tx.status.value,
            tx.decision_reason or '',
        ])

    return Response(
        content=output.getvalue(),
        media_type='text/csv',
        headers={'Content-Disposition': 'attachment; filename=transactions.csv'},
    )


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    tx = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return tx
