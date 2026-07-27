from datetime import datetime

from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.models.alert import Alert
from app.models.enums import TransactionStatus, AlertPriority
from app.services.rule_engine import evaluate_transaction


# Simple threshold config for Layer 1 only (later layers will feed the
# Decision Engine in MODULE 8, which combines rule/behaviour/ml/graph scores).
BLOCK_THRESHOLD = 80
REVIEW_THRESHOLD = 40


def process_new_transaction(db: Session, tx_in: Transaction) -> tuple[Transaction, list]:
    """
    Persists the transaction, runs Layer 1 (rule engine), sets a preliminary
    status/score, logs rule evaluations, and raises an alert if warranted.

    NOTE: final_score here reflects rule_score only, since Layers 2-4
    (behaviour, ML, graph) aren't implemented in this backend-core slice.
    The Decision Engine (Module 8) will later combine all four scores.
    """
    tx_in.timestamp = tx_in.timestamp or datetime.utcnow()
    db.add(tx_in)
    db.flush()  # assigns transaction_id without committing yet

    result = evaluate_transaction(db, tx_in)

    tx_in.rule_score = result.rule_score
    tx_in.final_score = result.rule_score  # placeholder until other layers exist

    if result.hard_block:
        tx_in.status = TransactionStatus.BLOCKED
        tx_in.decision_reason = result.hard_block_reason
    elif result.rule_score >= BLOCK_THRESHOLD:
        tx_in.status = TransactionStatus.BLOCKED
        tx_in.decision_reason = f"Rule score {result.rule_score} >= block threshold {BLOCK_THRESHOLD}"
    elif result.rule_score >= REVIEW_THRESHOLD:
        tx_in.status = TransactionStatus.UNDER_REVIEW
        tx_in.decision_reason = f"Rule score {result.rule_score} >= review threshold {REVIEW_THRESHOLD}"
    else:
        tx_in.status = TransactionStatus.APPROVED
        tx_in.decision_reason = "No significant risk indicators detected"

    for evaluation in result.evaluations:
        db.add(evaluation)

    if tx_in.status in (TransactionStatus.BLOCKED, TransactionStatus.UNDER_REVIEW):
        priority = AlertPriority.CRITICAL if tx_in.status == TransactionStatus.BLOCKED else AlertPriority.MEDIUM
        alert = Alert(
            transaction_id=tx_in.transaction_id,
            priority=priority,
        )
        db.add(alert)

    db.commit()
    db.refresh(tx_in)
    return tx_in, result.evaluations
