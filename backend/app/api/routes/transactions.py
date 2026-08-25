import csv
import io
import uuid
import random
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.transaction import Transaction
from app.models.customer import Customer
from app.models.enums import TransactionStatus, UserRole
from app.schemas.transaction import TransactionCreate, TransactionOut, TransactionDecisionOut
from app.services.transaction_service import process_new_transaction
from app.core.deps import require_role
from app.models.layer_evaluation import LayerEvaluation

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


# ─────────────────────────────────────────────────────────────
# Fraud Simulation Endpoint
# ─────────────────────────────────────────────────────────────
def _ts(hours_ago: float) -> datetime:
    return datetime.utcnow() - timedelta(hours=hours_ago)


def _build_tx(sender, receiver, amount, currency, location, ip_address,
              rule_score, behaviour_score, ml_score, graph_score,
              status, reason, hours_ago=0.0) -> Transaction:
    """Build a Transaction with pre-computed weighted final_score."""
    final_score = round(
        rule_score * 0.40 + ml_score * 0.30 + graph_score * 0.15 + behaviour_score * 0.15,
        2,
    )
    return Transaction(
        transaction_id=uuid.uuid4(),
        sender_id=sender.user_id,
        receiver_id=receiver.user_id,
        amount=amount,
        currency=currency,
        timestamp=_ts(hours_ago),
        ip_address=ip_address,
        location=location,
        rule_score=rule_score,
        behaviour_score=behaviour_score,
        ml_score=ml_score,
        graph_score=graph_score,
        final_score=final_score,
        status=status,
        decision_reason=reason,
    )


@router.post("/simulate-fraud", status_code=201)
def simulate_fraud_transactions(
    db: Session = Depends(get_db),
    _user=Depends(require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)),
):
    """
    Seeds 8 realistic fraud demonstration scenarios into the database.
    Each scenario uses real customer accounts and showcases a distinct fraud
    detection pattern with appropriate block/review/approve outcomes.
    Idempotent — skips scenarios that already exist (matched by first 80 chars of reason).
    """
    customers = db.query(Customer).all()
    if len(customers) < 20:
        raise HTTPException(
            status_code=422,
            detail=f"Need at least 20 customers in the database to run simulation (found {len(customers)}). Run seed.py first.",
        )

    pool = random.sample(customers, 20)
    scenarios: list[Transaction] = []

    # 1. SIM-Swap Account Takeover → BLOCKED
    scenarios.append(_build_tx(
        pool[0], pool[1], 4_800.00, "USD", "Harare, ZW", "41.78.92.14",
        rule_score=95, behaviour_score=85, ml_score=92, graph_score=60,
        status=TransactionStatus.BLOCKED,
        reason=(
            "HARD BLOCK — SIM Swap detected 2h before transaction. "
            "Rule: SIM Swap within 24h window (+40 pts). "
            "ML: 92% fraud probability (RandomForest). "
            "Behaviour: No prior transfers >$500 in 90 days (+30 pts). "
            "Final score: 90.75 → BLOCKED."
        ),
        hours_ago=0.5,
    ))

    # 2. Blacklisted Receiver → BLOCKED
    scenarios.append(_build_tx(
        pool[2], pool[3], 1_250.00, "USD", "Bulawayo, ZW", "197.218.45.9",
        rule_score=100, behaviour_score=70, ml_score=96, graph_score=88,
        status=TransactionStatus.BLOCKED,
        reason=(
            "HARD BLOCK — Receiver phone on national blacklist. "
            "Rule: Blacklisted Receiver (+50 pts, auto-block). "
            "ML: 96% fraud probability. "
            "Graph: Receiver has in-degree 24 from 18 distinct senders in 24h. "
            "Final score: 94.70 → BLOCKED."
        ),
        hours_ago=1.2,
    ))

    # 3. Impossible Travel (Harare → London in 45 min) → BLOCKED
    scenarios.append(_build_tx(
        pool[4], pool[5], 3_000.00, "USD", "London, UK", "78.153.212.78",
        rule_score=88, behaviour_score=65, ml_score=81, graph_score=40,
        status=TransactionStatus.BLOCKED,
        reason=(
            "BLOCKED — Impossible Travel detected. "
            "Previous transaction was in Harare, ZW — 10,800 km in 45 min implies 14,400 km/h. "
            "Rule: Impossible Travel (+35 pts). "
            "ML: 81% fraud probability (unusual location feature). "
            "Final score: 82.95 → BLOCKED."
        ),
        hours_ago=3.0,
    ))

    # 4. Money Mule Network → BLOCKED
    scenarios.append(_build_tx(
        pool[6], pool[7], 900.00, "USD", "Gweru, ZW", "196.43.77.201",
        rule_score=82, behaviour_score=80, ml_score=79, graph_score=93,
        status=TransactionStatus.BLOCKED,
        reason=(
            "BLOCKED — Suspicious Beneficiary / Money Mule pattern. "
            "Receiver has collected funds from 17 distinct senders in 24h. "
            "Rule: Suspicious Beneficiary (+30 pts). "
            "Graph: High in-degree hub node with elevated PageRank. "
            "Final score: 82.50 → BLOCKED."
        ),
        hours_ago=5.0,
    ))

    # 5. Rapid High-Value Burst (6 transactions in 10 min) → 3×BLOCKED, 3×UNDER_REVIEW
    burst_final = round(75 * 0.40 + 68 * 0.30 + 55 * 0.15 + 72 * 0.15, 2)
    for i in range(6):
        stat = TransactionStatus.BLOCKED if i >= 3 else TransactionStatus.UNDER_REVIEW
        outcome_str = "BLOCKED (3+ consecutive bursts)." if i >= 3 else "UNDER_REVIEW."
        scenarios.append(_build_tx(
            pool[8], pool[9], 2_000.00, "USD", "Harare, ZW", "41.78.99.55",
            rule_score=75, behaviour_score=72, ml_score=68, graph_score=55,
            status=stat,
            reason=(
                f"Rapid High-Value burst — transaction {i + 1}/6 in 10-minute window. "
                "Rule: Rapid High-Value Transactions (+25 pts), Daily Limit Exceeded (+20 pts). "
                f"ML: 68% fraud probability. Final score: {burst_final} → {outcome_str}"
            ),
            hours_ago=round(2 + i * 0.17, 2),
        ))

    # 6. Excessive PIN Failures + Unusually Large Amount → UNDER_REVIEW
    scenarios.append(_build_tx(
        pool[10], pool[11], 6_200.00, "USD", "Mutare, ZW", "197.218.80.5",
        rule_score=78, behaviour_score=60, ml_score=74, graph_score=35,
        status=TransactionStatus.UNDER_REVIEW,
        reason=(
            "UNDER REVIEW — PIN brute-force indicator + large amount. "
            "Rule: Excessive PIN Failures (5 failures in 30 min, +20 pts), "
            "Unusually Large Transaction $6,200 (+30 pts). "
            "ML: 74% fraud probability. "
            "Final score: 68.65 → UNDER REVIEW (analyst escalation required)."
        ),
        hours_ago=6.5,
    ))

    # 7. New Device + New Geographic Location → UNDER_REVIEW
    scenarios.append(_build_tx(
        pool[12], pool[13], 450.00, "USD", "Cape Town, ZA", "105.27.44.13",
        rule_score=45, behaviour_score=50, ml_score=42, graph_score=30,
        status=TransactionStatus.UNDER_REVIEW,
        reason=(
            "UNDER REVIEW — Moderate risk signals. "
            "Rule: New Device Detected (+15 pts), New Geographic Location (+10 pts). "
            "ML: 42% fraud probability. "
            "Final score: 44.00 → UNDER REVIEW (borderline, queued for analyst)."
        ),
        hours_ago=8.0,
    ))

    # 8. Legitimate Approved Baseline Transactions (×4) → APPROVED
    approved_data = [
        (pool[14], pool[15], 120.00,  "Harare, ZW",   "41.78.10.1",  5,  8, 3,  2,  "Low-risk routine P2P transfer between trusted accounts. All layers green. Final score: 4.85 → APPROVED."),
        (pool[16], pool[17], 55.50,   "Bulawayo, ZW", "197.218.4.5", 10, 12, 5,  4,  "Normal grocery bill split. All layers low. Final score: 8.25 → APPROVED."),
        (pool[18], pool[19], 200.00,  "Harare, ZW",   "41.100.25.9", 0,  5,  2,  0,  "Regular monthly rental contribution. No flags raised. Final score: 1.50 → APPROVED."),
        (pool[0],  pool[16], 310.00,  "Gweru, ZW",    "196.33.12.8", 8,  6,  4,  10, "Familiar beneficiary, known device, known location. Final score: 6.60 → APPROVED."),
    ]
    for (sa, ra, amt, loc, ip, rs, bs, ms, gs, reason) in approved_data:
        scenarios.append(_build_tx(
            sa, ra, amt, "USD", loc, ip,
            rule_score=rs, behaviour_score=bs, ml_score=ms, graph_score=gs,
            status=TransactionStatus.APPROVED,
            reason=reason,
            hours_ago=round(random.uniform(10, 72), 2),
        ))

    # Persist — skip any already-existing scenarios (de-dup by first 80 chars of reason)
    existing_reasons = {
        (t.decision_reason or "")[:80]
        for t in db.query(Transaction.decision_reason).all()
        if t.decision_reason
    }

    added = []
    for tx in scenarios:
        key = (tx.decision_reason or "")[:80]
        if key in existing_reasons:
            continue
        db.add(tx)
        existing_reasons.add(key)
        added.append({
            "transaction_id": str(tx.transaction_id),
            "amount": tx.amount,
            "status": tx.status.value,
            "final_score": tx.final_score,
        })

    db.commit()

    blocked   = sum(1 for t in added if t["status"] == "blocked")
    review    = sum(1 for t in added if t["status"] == "under_review")
    approved  = sum(1 for t in added if t["status"] == "approved")

    return {
        "message": f"Fraud simulation complete — {len(added)} transactions created.",
        "summary": {"blocked": blocked, "under_review": review, "approved": approved},
        "transactions": added,
    }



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
            # reject obvious invalid self-transfers in CSV
            if payload.sender_id == payload.receiver_id:
                raise ValueError('sender_id and receiver_id must be different')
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


@router.get("/{transaction_id}", response_model=TransactionDecisionOut)
def get_transaction(
    transaction_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    tx = db.query(Transaction).filter(Transaction.transaction_id == transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    layers = db.query(LayerEvaluation).filter(LayerEvaluation.transaction_id == transaction_id).all()
    from app.models.rule_evaluation import RuleEvaluation
    rules = db.query(RuleEvaluation).filter(RuleEvaluation.transaction_id == transaction_id).all()
    return TransactionDecisionOut(transaction=tx, rule_evaluations=rules, layer_evaluations=layers)

