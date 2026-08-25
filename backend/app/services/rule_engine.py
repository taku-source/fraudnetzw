"""
MODULE 4: RULE-BASED FRAUD DETECTION ENGINE (Layer 1)

Evaluates a transaction against every active FraudRule and produces:
  - a rule_score (0-100, capped)
  - a list of RuleEvaluation records (explainable, one per rule checked)
  - a flag for whether any hard-block rule fired

Each rule category has its own "checker" function that knows how to pull
the relevant facts (from the transaction, customer history, devices,
sim swap events, auth events) and compare them against condition_json.

This is intentionally data-driven: adding a new rule of an existing
rule_type requires zero code changes, just a new FraudRule row.
"""
from datetime import datetime, timedelta
from typing import Callable

from sqlalchemy.orm import Session

from app.models.transaction import Transaction
from app.models.rule import FraudRule
from app.models.rule_evaluation import RuleEvaluation
from app.models.device import Device
from app.models.events import SimSwapEvent, AuthenticationEvent
from app.models.blacklist import BlacklistEntry
from app.models.enums import RuleCategory


class RuleEngineResult:
    def __init__(self):
        self.rule_score: float = 0.0
        self.hard_block: bool = False
        self.hard_block_reason: str = ""
        self.evaluations: list[RuleEvaluation] = []


# ---------------------------------------------------------------------------
# Individual rule-type checkers.
# Signature: (db, transaction, rule) -> (triggered: bool, explanation: str)
# ---------------------------------------------------------------------------

def check_large_amount(db: Session, tx: Transaction, rule: FraudRule):
    threshold = rule.condition_json.get("amount_threshold", 0)
    if tx.amount >= threshold:
        return True, f"Transaction amount {tx.amount} >= threshold {threshold}"
    return False, ""


def check_rapid_high_value(db: Session, tx: Transaction, rule: FraudRule):
    window_minutes = rule.condition_json.get("window_minutes", 10)
    min_amount = rule.condition_json.get("min_amount", 0)
    min_count = rule.condition_json.get("min_count", 3)

    window_start = tx.timestamp - timedelta(minutes=window_minutes)
    count = (
        db.query(Transaction)
        .filter(
            Transaction.sender_id == tx.sender_id,
            Transaction.amount >= min_amount,
            Transaction.timestamp >= window_start,
            Transaction.timestamp <= tx.timestamp,
        )
        .count()
    )
    if count >= min_count:
        return True, f"{count} high-value transactions (>= {min_amount}) in last {window_minutes} min"
    return False, ""


def check_transaction_frequency(db: Session, tx: Transaction, rule: FraudRule):
    window_minutes = rule.condition_json.get("window_minutes", 60)
    max_count = rule.condition_json.get("max_count", 10)

    window_start = tx.timestamp - timedelta(minutes=window_minutes)
    count = (
        db.query(Transaction)
        .filter(
            Transaction.sender_id == tx.sender_id,
            Transaction.timestamp >= window_start,
            Transaction.timestamp <= tx.timestamp,
        )
        .count()
    )
    if count > max_count:
        return True, f"{count} transactions in last {window_minutes} min exceeds limit {max_count}"
    return False, ""


def check_daily_limit_exceeded(db: Session, tx: Transaction, rule: FraudRule):
    daily_limit = rule.condition_json.get("daily_limit", 0)
    day_start = tx.timestamp.replace(hour=0, minute=0, second=0, microsecond=0)
    total = (
        db.query(Transaction)
        .filter(
            Transaction.sender_id == tx.sender_id,
            Transaction.timestamp >= day_start,
            Transaction.timestamp <= tx.timestamp,
        )
        .all()
    )
    total_amount = sum(t.amount for t in total) + tx.amount
    if total_amount > daily_limit:
        return True, f"Daily total {total_amount:.2f} exceeds limit {daily_limit}"
    return False, ""


def check_new_device(db: Session, tx: Transaction, rule: FraudRule):
    if tx.device_id is None:
        return False, ""
    device = db.query(Device).filter(Device.device_id == tx.device_id).first()
    if device and not device.trusted:
        prior_tx_count = (
            db.query(Transaction)
            .filter(Transaction.device_id == tx.device_id, Transaction.transaction_id != tx.transaction_id)
            .count()
        )
        if prior_tx_count == 0:
            return True, "Transaction originates from a previously unseen, untrusted device"
    return False, ""


def check_shared_device(db: Session, tx: Transaction, rule: FraudRule):
    if tx.device_id is None:
        return False, ""
    max_accounts = rule.condition_json.get("max_accounts", 1)
    distinct_users = (
        db.query(Transaction.sender_id)
        .filter(Transaction.device_id == tx.device_id)
        .distinct()
        .count()
    )
    if distinct_users > max_accounts:
        return True, f"Device linked to {distinct_users} different accounts (limit {max_accounts})"
    return False, ""


def check_impossible_travel(db: Session, tx: Transaction, rule: FraudRule):
    max_speed_kmh = rule.condition_json.get("max_plausible_speed_kmh", 900)
    last_tx = (
        db.query(Transaction)
        .filter(Transaction.sender_id == tx.sender_id, Transaction.transaction_id != tx.transaction_id)
        .order_by(Transaction.timestamp.desc())
        .first()
    )
    # Full geo-distance calc requires lat/lng; this flags rapid location changes
    # as a simplified proxy. Replace with haversine distance once lat/lng columns
    # are captured from the mobile app.
    if last_tx and last_tx.location and tx.location and last_tx.location != tx.location:
        elapsed_hours = (tx.timestamp - last_tx.timestamp).total_seconds() / 3600
        if elapsed_hours < 1:
            return True, (
                f"Location changed from '{last_tx.location}' to '{tx.location}' "
                f"within {elapsed_hours:.2f}h — implausible without travel"
            )
    return False, ""


def check_new_location(db: Session, tx: Transaction, rule: FraudRule):
    if not tx.location:
        return False, ""
    seen_before = (
        db.query(Transaction)
        .filter(
            Transaction.sender_id == tx.sender_id,
            Transaction.location == tx.location,
            Transaction.transaction_id != tx.transaction_id,
        )
        .first()
    )
    if not seen_before:
        return True, f"First transaction ever from location '{tx.location}'"
    return False, ""


def check_recent_sim_swap(db: Session, tx: Transaction, rule: FraudRule):
    window_hours = rule.condition_json.get("window_hours", 24)
    cutoff = tx.timestamp - timedelta(hours=window_hours)
    swap = (
        db.query(SimSwapEvent)
        .filter(SimSwapEvent.user_id == tx.sender_id, SimSwapEvent.swapped_at >= cutoff)
        .first()
    )
    if swap:
        return True, f"SIM swap detected within {window_hours}h prior to transaction"
    return False, ""


def check_excessive_pin_failures(db: Session, tx: Transaction, rule: FraudRule):
    window_minutes = rule.condition_json.get("window_minutes", 30)
    max_failures = rule.condition_json.get("max_failures", 3)
    cutoff = tx.timestamp - timedelta(minutes=window_minutes)
    count = (
        db.query(AuthenticationEvent)
        .filter(
            AuthenticationEvent.user_id == tx.sender_id,
            AuthenticationEvent.event_type == "pin_failure",
            AuthenticationEvent.occurred_at >= cutoff,
        )
        .count()
    )
    if count >= max_failures:
        return True, f"{count} PIN failures in last {window_minutes} min"
    return False, ""


def check_excessive_otp_requests(db: Session, tx: Transaction, rule: FraudRule):
    window_minutes = rule.condition_json.get("window_minutes", 30)
    max_requests = rule.condition_json.get("max_requests", 5)
    cutoff = tx.timestamp - timedelta(minutes=window_minutes)
    count = (
        db.query(AuthenticationEvent)
        .filter(
            AuthenticationEvent.user_id == tx.sender_id,
            AuthenticationEvent.event_type == "otp_request",
            AuthenticationEvent.occurred_at >= cutoff,
        )
        .count()
    )
    if count >= max_requests:
        return True, f"{count} OTP requests in last {window_minutes} min"
    return False, ""


def check_blacklisted_receiver(db: Session, tx: Transaction, rule: FraudRule):
    entry = (
        db.query(BlacklistEntry)
        .filter(BlacklistEntry.entity_type == "account", BlacklistEntry.entity_value == str(tx.receiver_id))
        .first()
    )
    if entry:
        return True, f"Receiver is blacklisted: {entry.reason or 'no reason recorded'}"
    return False, ""


def check_suspicious_beneficiary(db: Session, tx: Transaction, rule: FraudRule):
    min_incoming_senders = rule.condition_json.get("min_distinct_senders", 10)
    window_hours = rule.condition_json.get("window_hours", 24)
    cutoff = tx.timestamp - timedelta(hours=window_hours)
    distinct_senders = (
        db.query(Transaction.sender_id)
        .filter(Transaction.receiver_id == tx.receiver_id, Transaction.timestamp >= cutoff)
        .distinct()
        .count()
    )
    if distinct_senders >= min_incoming_senders:
        return True, (
            f"Receiver got funds from {distinct_senders} distinct senders in {window_hours}h "
            f"— possible money mule collection point"
        )
    return False, ""


# Maps FraudRule.rule_type -> checker function
RULE_TYPE_CHECKERS: dict[str, Callable] = {
    "large_amount": check_large_amount,
    "rapid_high_value": check_rapid_high_value,
    "transaction_frequency": check_transaction_frequency,
    "daily_limit_exceeded": check_daily_limit_exceeded,
    "new_device": check_new_device,
    "shared_device": check_shared_device,
    "impossible_travel": check_impossible_travel,
    "new_location": check_new_location,
    "recent_sim_swap": check_recent_sim_swap,
    "excessive_pin_failures": check_excessive_pin_failures,
    "excessive_otp_requests": check_excessive_otp_requests,
    "blacklisted_receiver": check_blacklisted_receiver,
    "suspicious_beneficiary": check_suspicious_beneficiary,
}


def _rule_on_cooldown(db: Session, tx: Transaction, rule: FraudRule) -> bool:
    """A rule that recently triggered for this sender is skipped until cooldown elapses."""
    if not rule.cooldown_seconds:
        return False
    cutoff = tx.timestamp - timedelta(seconds=rule.cooldown_seconds)
    recent = (
        db.query(RuleEvaluation)
        .join(Transaction, RuleEvaluation.transaction_id == Transaction.transaction_id)
        .filter(
            RuleEvaluation.rule_id == rule.rule_id,
            RuleEvaluation.triggered == True,  # noqa: E712
            Transaction.sender_id == tx.sender_id,
            RuleEvaluation.evaluated_at >= cutoff,
        )
        .first()
    )
    return recent is not None


def evaluate_transaction(db: Session, tx: Transaction) -> RuleEngineResult:
    """
    Runs every active FraudRule against `tx`, records an explainable
    RuleEvaluation row for each rule (triggered or not), and returns
    the aggregated result.
    """
    result = RuleEngineResult()
    active_rules = db.query(FraudRule).filter(FraudRule.is_active == True).all()  # noqa: E712

    total_points = 0
    for rule in active_rules:
        checker = RULE_TYPE_CHECKERS.get(rule.rule_type)
        if checker is None:
            # Unknown rule_type - skip but don't crash the pipeline
            continue

        if _rule_on_cooldown(db, tx, rule):
            continue

        triggered, explanation = checker(db, tx, rule)
        points_awarded = rule.points if triggered else 0

        evaluation = RuleEvaluation(
            transaction_id=tx.transaction_id,
            rule_id=rule.rule_id,
            rule_version=rule.version,
            triggered=triggered,
            points_awarded=points_awarded,
            explanation=explanation or f"Rule '{rule.name}' did not trigger",
            evaluated_at=datetime.utcnow(),
        )
        result.evaluations.append(evaluation)

        if triggered:
            total_points += points_awarded
            if rule.is_hard_block:
                result.hard_block = True
                result.hard_block_reason = f"Hard-block rule '{rule.name}' triggered: {explanation}"

    result.rule_score = min(100.0, float(total_points))
    # Occupation-based adjustment (light touch): increase score for known high-risk occupations
    try:
        sender = None
        if hasattr(tx, 'sender') and tx.sender:
            sender = tx.sender
        else:
            from app.models.customer import Customer
            sender = db.query(Customer).filter(Customer.user_id == tx.sender_id).first()
        if sender and getattr(sender, 'occupation', None):
            occ = sender.occupation.lower()
            if any(k in occ for k in ['money changer', 'cash courier', 'agent', 'hawala', 'money transfer']):
                result.rule_score = min(100.0, result.rule_score + 20)
            elif any(k in occ for k in ['merchant', 'market vendor', 'small business']):
                result.rule_score = min(100.0, result.rule_score + 8)
    except Exception:
        pass
    return result
