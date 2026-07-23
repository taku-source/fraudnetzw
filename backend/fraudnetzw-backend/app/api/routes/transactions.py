import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transaction import Transaction
from app.models.enums import TransactionStatus, UserRole
from app.schemas.transaction import TransactionCreate, TransactionOut, TransactionDecisionOut
from app.services.transaction_service import process_new_transaction
from app.core.deps import require_role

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
    return TransactionDecisionOut(transaction=tx, rule_evaluations=evaluations)


@router.get("", response_model=list[TransactionOut])
def list_transactions(
    status_filter: Optional[TransactionStatus] = Query(None, alias="status"),
    sender_id: Optional[uuid.UUID] = None,
    receiver_id: Optional[uuid.UUID] = None,
    min_amount: Optional[float] = None,
    max_amount: Optional[float] = None,
    limit: int = Query(50, le=500),
    offset: int = 0,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    query = db.query(Transaction)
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

    return (
        query.order_by(Transaction.timestamp.desc())
        .offset(offset)
        .limit(limit)
        .all()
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
