import csv
import io
import uuid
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
    tx, evaluations = process_new_transaction(db, tx)
    # also return layer evaluations for explainability
    layers = db.query(LayerEvaluation).filter(LayerEvaluation.transaction_id == tx.transaction_id).all()
    return TransactionDecisionOut(transaction=tx, rule_evaluations=evaluations, layer_evaluations=layers)


def apply_transaction_filters(
    query,
    status_filter: Optional[TransactionStatus] = None,
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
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
    return query


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    status_filter: Optional[TransactionStatus] = Query(None, alias='status'),
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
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
    )
    return query.order_by(Transaction.timestamp.desc()).all()


@router.post("/import-csv", status_code=201)
def import_transactions_csv(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    try:
        content = file.file.read().decode('utf-8')
        reader = csv.DictReader(io.StringIO(content))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid CSV upload: {exc}")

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
