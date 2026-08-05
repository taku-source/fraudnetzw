from sqlalchemy.orm import Session
from datetime import timedelta

from app.models.transaction import Transaction
from app.models.transaction import Transaction as TxModel


def compute_behaviour_score(db: Session, tx: Transaction) -> float:
    """Compute simple behavioural heuristics producing a 0-100 score.

    Heuristics included:
    - rapid transaction frequency (short window)
    - unusual amount relative to sender history
    - change in average amount

    This is intentionally simple; replace with a full behavioural model later.
    """
    try:
        # recent transactions for this sender
        window_hours = 24
        cutoff = tx.timestamp - timedelta(hours=window_hours)
        recent = (
            db.query(TxModel)
            .filter(TxModel.sender_id == tx.sender_id, TxModel.timestamp >= cutoff)
            .all()
        )
        score = 0.0
        if recent:
            # frequency component
            freq = len(recent)
            if freq >= 10:
                score += 30.0
            elif freq >= 5:
                score += 15.0

            # amount anomaly: compare tx.amount to average
            avg = sum(r.amount for r in recent) / len(recent)
            if avg > 0:
                ratio = tx.amount / (avg + 1e-9)
                if ratio >= 5:
                    score += 40.0
                elif ratio >= 2:
                    score += 20.0
        else:
            # first activity from this sender in window -> small boost
            score += 5.0

        return round(min(100.0, score), 2)
    except Exception:
        return 0.0
