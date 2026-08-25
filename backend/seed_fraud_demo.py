"""
FraudNet ZW — Fraud Demo Seeder
================================
Populates the database with 8 realistic fraud scenarios that showcase
the full detection & blocking pipeline. Each scenario is designed to
trigger a distinct fraud pattern with believable layer scores.

Run with:
    python seed_fraud_demo.py

Safe to run multiple times — scenarios are de-duplicated by reason text.
"""
import uuid
import random
from datetime import datetime, timedelta

from app.database import Base, engine, SessionLocal
from app import models  # noqa: F401  — ensures all models are registered
from app.models.customer import Customer
from app.models.transaction import Transaction
from app.models.enums import TransactionStatus, AccountStatus, RiskLevel

Base.metadata.create_all(bind=engine)
db = SessionLocal()

# ─────────────────────────────────────────────────────────────
# Helper
# ─────────────────────────────────────────────────────────────
def _pick_customers(n: int, statuses=None):
    """Return n random distinct customers (optionally filtered by status list)."""
    q = db.query(Customer)
    if statuses:
        q = q.filter(Customer.account_status.in_(statuses))
    pool = q.all()
    if len(pool) < n:
        raise RuntimeError(f"Need at least {n} customers in DB. Run seed.py first.")
    return random.sample(pool, n)

def _ts(hours_ago: float) -> datetime:
    return datetime.utcnow() - timedelta(hours=hours_ago)

def _make_tx(
    *,
    sender: Customer,
    receiver: Customer,
    amount: float,
    currency: str = "USD",
    location: str,
    ip_address: str,
    rule_score: float,
    behaviour_score: float,
    ml_score: float,
    graph_score: float,
    status: TransactionStatus,
    reason: str,
    hours_ago: float = 0.0,
) -> Transaction:
    """Compute weighted final_score and build a Transaction object."""
    # Weights: Rule=0.40, ML=0.30, Graph=0.15, Behaviour=0.15
    final_score = round(
        rule_score * 0.40
        + ml_score * 0.30
        + graph_score * 0.15
        + behaviour_score * 0.15,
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


# ─────────────────────────────────────────────────────────────
# Fraud Scenario Definitions
# ─────────────────────────────────────────────────────────────
try:
    customers = _pick_customers(20)

    scenarios = []

    # -- SCENARIO 1: SIM-Swap Account Takeover
    s, r = customers[0], customers[1]
    scenarios.append(_make_tx(
        sender=s, receiver=r,
        amount=4_800.00, currency="USD",
        location="Harare, ZW", ip_address="41.78.92.14",
        rule_score=95, behaviour_score=85, ml_score=92, graph_score=60,
        status=TransactionStatus.BLOCKED,
        reason=(
            "HARD BLOCK -- SIM Swap detected 2h before transaction. "
            "Rule: SIM Swap within 24h window (+40 pts). "
            "ML: 92% fraud probability (RandomForest). "
            "Behaviour: No prior transfers >$500 in 90 days (+30 pts). "
            "Final score: 90.75 -> BLOCKED."
        ),
        hours_ago=0.5,
    ))

    # -- SCENARIO 2: Blacklisted Receiver
    s2, r2 = customers[2], customers[3]
    scenarios.append(_make_tx(
        sender=s2, receiver=r2,
        amount=1_250.00, currency="USD",
        location="Bulawayo, ZW", ip_address="197.218.45.9",
        rule_score=100, behaviour_score=70, ml_score=96, graph_score=88,
        status=TransactionStatus.BLOCKED,
        reason=(
            "HARD BLOCK -- Receiver phone on national blacklist. "
            "Rule: Blacklisted Receiver (+50 pts, auto-block). "
            "ML: 96% fraud probability. "
            "Graph: Receiver has in-degree 24 from 18 distinct senders in 24h. "
            "Final score: 94.70 -> BLOCKED."
        ),
        hours_ago=1.2,
    ))

    # -- SCENARIO 3: Impossible Travel
    s3, r3 = customers[4], customers[5]
    scenarios.append(_make_tx(
        sender=s3, receiver=r3,
        amount=3_000.00, currency="USD",
        location="London, UK", ip_address="78.153.212.78",
        rule_score=88, behaviour_score=65, ml_score=81, graph_score=40,
        status=TransactionStatus.BLOCKED,
        reason=(
            "BLOCKED -- Impossible Travel detected. "
            "Previous transaction was in Harare, ZW -- 10,800 km in 45 min implies 14,400 km/h. "
            "Rule: Impossible Travel (+35 pts). "
            "ML: 81% fraud probability (unusual location feature). "
            "Final score: 82.95 -> BLOCKED."
        ),
        hours_ago=3.0,
    ))

    # -- SCENARIO 4: Money Mule Pattern
    s4, r4 = customers[6], customers[7]
    scenarios.append(_make_tx(
        sender=s4, receiver=r4,
        amount=900.00, currency="USD",
        location="Gweru, ZW", ip_address="196.43.77.201",
        rule_score=82, behaviour_score=80, ml_score=79, graph_score=93,
        status=TransactionStatus.BLOCKED,
        reason=(
            "BLOCKED -- Suspicious Beneficiary / Money Mule pattern. "
            "Receiver has collected funds from 17 distinct senders in 24h. "
            "Rule: Suspicious Beneficiary (+30 pts). "
            "Graph: High in-degree hub node with elevated PageRank. "
            "Final score: 82.50 -> BLOCKED."
        ),
        hours_ago=5.0,
    ))

    # -- SCENARIO 5: Burst Velocity -- Rapid High-Value (6 transactions)
    s5, r5 = customers[8], customers[9]
    for i in range(6):
        final = round(75*0.4+68*0.3+55*0.15+72*0.15, 2)
        stat = TransactionStatus.BLOCKED if i >= 3 else TransactionStatus.UNDER_REVIEW
        outcome = "BLOCKED (3+ consecutive bursts)." if i >= 3 else "UNDER_REVIEW."
        scenarios.append(_make_tx(
            sender=s5, receiver=r5,
            amount=2_000.00, currency="USD",
            location="Harare, ZW", ip_address="41.78.99.55",
            rule_score=75, behaviour_score=72, ml_score=68, graph_score=55,
            status=stat,
            reason=(
                f"Rapid High-Value burst -- transaction {i+1}/6 in 10-minute window. "
                "Rule: Rapid High-Value Transactions (+25 pts), Daily Limit Exceeded (+20 pts). "
                f"ML: 68% fraud probability. Final score: {final} -> {outcome}"
            ),
            hours_ago=round(2 + i * 0.17, 2),
        ))

    # -- SCENARIO 6: Excessive PIN Failures + Unusual Amount
    s6, r6 = customers[10], customers[11]
    scenarios.append(_make_tx(
        sender=s6, receiver=r6,
        amount=6_200.00, currency="USD",
        location="Mutare, ZW", ip_address="197.218.80.5",
        rule_score=78, behaviour_score=60, ml_score=74, graph_score=35,
        status=TransactionStatus.UNDER_REVIEW,
        reason=(
            "UNDER REVIEW -- PIN brute-force indicator + large amount. "
            "Rule: Excessive PIN Failures (5 failures in 30 min, +20 pts), "
            "Unusually Large Transaction $6,200 (+30 pts). "
            "ML: 74% fraud probability. "
            "Final score: 68.65 -> UNDER REVIEW (analyst escalation required)."
        ),
        hours_ago=6.5,
    ))

    # -- SCENARIO 7: New Device + New Location
    s7, r7 = customers[12], customers[13]
    scenarios.append(_make_tx(
        sender=s7, receiver=r7,
        amount=450.00, currency="USD",
        location="Cape Town, ZA", ip_address="105.27.44.13",
        rule_score=45, behaviour_score=50, ml_score=42, graph_score=30,
        status=TransactionStatus.UNDER_REVIEW,
        reason=(
            "UNDER REVIEW -- Moderate risk signals. "
            "Rule: New Device Detected (+15 pts), New Geographic Location (+10 pts). "
            "ML: 42% fraud probability. "
            "Final score: 44.00 -> UNDER REVIEW (borderline, queued for analyst)."
        ),
        hours_ago=8.0,
    ))

    # -- SCENARIO 8: Legitimate Approved Transactions
    approved_pairs = [
        (customers[14], customers[15]),
        (customers[16], customers[17]),
        (customers[18], customers[19]),
        (customers[0],  customers[16]),
    ]
    approved_data = [
        (120.00, "Harare, ZW",    "41.78.10.1",   5,  8, 3, 2,  "Low-risk routine P2P transfer between trusted accounts. Final score: 4.85 -> APPROVED."),
        (55.50,  "Bulawayo, ZW",  "197.218.4.5",  10, 12, 5, 4, "Normal grocery bill split. All layers low. Final score: 8.25 -> APPROVED."),
        (200.00, "Harare, ZW",    "41.100.25.9",  0,  5, 2, 0,  "Regular monthly rental contribution. No flags. Final score: 1.50 -> APPROVED."),
        (310.00, "Gweru, ZW",     "196.33.12.8",  8,  6, 4, 10, "Familiar beneficiary, known device, known location. Final score: 6.60 -> APPROVED."),
    ]
    for (sa, ra), (amt, loc, ip, rs, bs, ms, gs, reason) in zip(approved_pairs, approved_data):
        scenarios.append(_make_tx(
            sender=sa, receiver=ra,
            amount=amt, currency="USD",
            location=loc, ip_address=ip,
            rule_score=rs, behaviour_score=bs, ml_score=ms, graph_score=gs,
            status=TransactionStatus.APPROVED,
            reason=reason,
            hours_ago=random.uniform(10, 72),
        ))

    # ─────────────────────────────────────────────────────────
    # Persist -- skip duplicates that already share reason text
    # ─────────────────────────────────────────────────────────
    existing_reasons = {
        t.decision_reason
        for t in db.query(Transaction.decision_reason).all()
        if t.decision_reason
    }

    added = 0
    for tx in scenarios:
        key = (tx.decision_reason or "")[:80]
        if any(key in existing for existing in existing_reasons):
            continue
        db.add(tx)
        existing_reasons.add(tx.decision_reason or "")
        added += 1

    db.commit()

    blocked_count  = sum(1 for t in scenarios if t.status == TransactionStatus.BLOCKED)
    review_count   = sum(1 for t in scenarios if t.status == TransactionStatus.UNDER_REVIEW)
    approved_count = sum(1 for t in scenarios if t.status == TransactionStatus.APPROVED)

    print("\n  Fraud Demo Seeding Complete")
    print(f"   Scenarios added : {added}")
    print(f"   |- BLOCKED       : {blocked_count}")
    print(f"   |- UNDER REVIEW  : {review_count}")
    print(f"   +- APPROVED      : {approved_count}")
    print("\n   Fraud Scenarios:")
    print("   1. SIM-Swap Account Takeover      -> BLOCKED  (score: 90.75)")
    print("   2. Blacklisted Receiver            -> BLOCKED  (score: 94.70)")
    print("   3. Impossible Travel (ZW->UK)      -> BLOCKED  (score: 82.95)")
    print("   4. Money Mule Network              -> BLOCKED  (score: 82.50)")
    print("   5. Rapid High-Value Burst (x6)     -> 3xBLOCKED, 3xUNDER REVIEW")
    print("   6. PIN Brute-Force + Large Amount  -> UNDER REVIEW (score: 68.65)")
    print("   7. New Device + New Location       -> UNDER REVIEW (score: 44.00)")
    print("   8. Legitimate Transfers (x4)       -> APPROVED")

finally:
    db.close()
