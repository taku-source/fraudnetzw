from datetime import datetime

from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.models.alert import Alert
from app.models.enums import TransactionStatus, AlertPriority
from app.services.rule_engine import evaluate_transaction
from app.services.ml_service import get_ml_score
from app.services.graph_service import compute_graph_score
from app.services.behaviour_service import compute_behaviour_score
from app.models.layer_evaluation import LayerEvaluation
from app.config import settings


# Decision Engine uses the final weighted score from all fraud layers.
BLOCK_THRESHOLD = float(settings.FINAL_BLOCK_THRESHOLD)
REVIEW_THRESHOLD = float(settings.FINAL_REVIEW_THRESHOLD)


def process_new_transaction(db: Session, tx_in: Transaction) -> tuple[Transaction, list]:
    """
    Persists the transaction, runs Layer 1 (rule engine), sets scores for all
    layers, computes the final weighted risk score, and makes a decision.

    NOTE: the final transaction decision now uses the aggregated `final_score`
    from rule, behaviour, ML and graph layers, while still honoring hard-blocks.
    """
    tx_in.timestamp = tx_in.timestamp or datetime.utcnow()
    db.add(tx_in)
    db.flush()  # assigns transaction_id without committing yet

    result = evaluate_transaction(db, tx_in)

    tx_in.rule_score = result.rule_score

    # Layer 2: behaviour_score (implemented in behaviour_service)
    behaviour = compute_behaviour_score(db, tx_in)
    tx_in.behaviour_score = behaviour
    db.add(LayerEvaluation(transaction_id=tx_in.transaction_id, layer_name="behaviour", score=behaviour, explanation="Behaviour heuristics"))

    # Layer 3: ML score
    ml_score = get_ml_score(db, tx_in)
    tx_in.ml_score = ml_score
    db.add(LayerEvaluation(transaction_id=tx_in.transaction_id, layer_name="ml", score=ml_score, explanation="ML model score or fallback heuristic"))

    # Layer 4: graph score
    graph_score = compute_graph_score(db, tx_in)
    tx_in.graph_score = graph_score
    db.add(LayerEvaluation(transaction_id=tx_in.transaction_id, layer_name="graph", score=graph_score, explanation="Graph PageRank-based score"))

    # Decision Engine: combine layer scores into one final score using configured weights
    # Normalize weights
    w_rule = float(settings.WEIGHT_RULE)
    w_ml = float(settings.WEIGHT_ML)
    w_graph = float(settings.WEIGHT_GRAPH)
    w_behaviour = float(settings.WEIGHT_BEHAVIOUR)
    total_w = w_rule + w_ml + w_graph + w_behaviour or 1.0
    final = (
        (w_rule * float(tx_in.rule_score or 0.0)
         + w_ml * float(tx_in.ml_score or 0.0)
         + w_graph * float(tx_in.graph_score or 0.0)
         + w_behaviour * float(tx_in.behaviour_score or 0.0))
        / total_w
    )
    tx_in.final_score = round(final, 2)
    db.add(LayerEvaluation(transaction_id=tx_in.transaction_id, layer_name="final", score=tx_in.final_score, explanation=f"Weighted aggregate (w_rule={w_rule},w_ml={w_ml},w_graph={w_graph},w_behaviour={w_behaviour})"))

    if result.hard_block:
        tx_in.status = TransactionStatus.BLOCKED
        tx_in.decision_reason = result.hard_block_reason
    elif tx_in.final_score >= BLOCK_THRESHOLD:
        tx_in.status = TransactionStatus.BLOCKED
        tx_in.decision_reason = (
            f"Final score {tx_in.final_score} >= block threshold {BLOCK_THRESHOLD}"
        )
    elif tx_in.final_score >= REVIEW_THRESHOLD:
        tx_in.status = TransactionStatus.UNDER_REVIEW
        tx_in.decision_reason = (
            f"Final score {tx_in.final_score} >= review threshold {REVIEW_THRESHOLD}"
        )
    else:
        tx_in.status = TransactionStatus.APPROVED
        tx_in.decision_reason = (
            f"Final score {tx_in.final_score} below review threshold {REVIEW_THRESHOLD}"
        )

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
