"""
Bootstraps the database: creates all tables, one initial Administrator
account, and a starter set of example fraud rules covering every
MODULE 4 rule category from the spec.

Run once after setting up your .env / PostgreSQL instance:
    python seed.py
"""
from app.database import Base, engine, SessionLocal
from app import models  # noqa: F401
from app.models.user import SystemUser
from app.models.rule import FraudRule
from app.models.enums import UserRole, RuleCategory
from app.core.security import hash_password

Base.metadata.create_all(bind=engine)

db = SessionLocal()

try:
    if not db.query(SystemUser).filter(SystemUser.email == "admin@fraudnetzw.co.zw").first():
        admin = SystemUser(
            full_name="System Administrator",
            email="admin@fraudnetzw.co.zw",
            phone_number="+263771234567",
            department="IT / Fraud Operations",
            hashed_password=hash_password("ChangeMe123!"),
            role=UserRole.ADMINISTRATOR,
        )
        db.add(admin)
        print("Created admin: admin@fraudnetzw.co.zw / ChangeMe123!  (change this immediately)")

    example_rules = [
        FraudRule(
            name="Unusually Large Transaction",
            category=RuleCategory.AMOUNT,
            rule_type="large_amount",
            description="Flags any single transaction above the configured threshold.",
            severity="high",
            confidence=80,
            points=30,
            condition_json={"amount_threshold": 5000},
        ),
        FraudRule(
            name="Rapid High-Value Transactions",
            category=RuleCategory.AMOUNT,
            rule_type="rapid_high_value",
            description="Multiple high-value transfers in a short window.",
            severity="high",
            confidence=75,
            points=25,
            condition_json={"window_minutes": 10, "min_amount": 1000, "min_count": 3},
        ),
        FraudRule(
            name="Daily Transaction Limit Exceeded",
            category=RuleCategory.FREQUENCY,
            rule_type="daily_limit_exceeded",
            description="Cumulative daily transfer volume exceeds account limit.",
            severity="medium",
            confidence=70,
            points=20,
            condition_json={"daily_limit": 10000},
        ),
        FraudRule(
            name="Multiple Transactions Within Short Time",
            category=RuleCategory.FREQUENCY,
            rule_type="transaction_frequency",
            description="Sender exceeds a plausible number of transactions per hour.",
            severity="medium",
            confidence=65,
            points=15,
            condition_json={"window_minutes": 60, "max_count": 10},
        ),
        FraudRule(
            name="New Device Detected",
            category=RuleCategory.DEVICE,
            rule_type="new_device",
            description="Transaction from a device never seen before, not yet trusted.",
            severity="medium",
            confidence=60,
            points=15,
            condition_json={},
        ),
        FraudRule(
            name="Multiple Accounts Using Same Device",
            category=RuleCategory.DEVICE,
            rule_type="shared_device",
            description="Same device used by more accounts than expected.",
            severity="high",
            confidence=75,
            points=25,
            condition_json={"max_accounts": 1},
        ),
        FraudRule(
            name="Impossible Travel Detection",
            category=RuleCategory.LOCATION,
            rule_type="impossible_travel",
            description="Location changed implausibly fast between consecutive transactions.",
            severity="critical",
            confidence=85,
            points=35,
            is_hard_block=False,
            condition_json={"max_plausible_speed_kmh": 900},
        ),
        FraudRule(
            name="New Geographic Location",
            category=RuleCategory.LOCATION,
            rule_type="new_location",
            description="First-ever transaction from this location for this sender.",
            severity="low",
            confidence=50,
            points=10,
            condition_json={},
        ),
        FraudRule(
            name="Recent SIM Swap",
            category=RuleCategory.SIM,
            rule_type="recent_sim_swap",
            description="A SIM swap occurred shortly before this transaction — high mule/takeover risk.",
            severity="critical",
            confidence=90,
            points=40,
            is_hard_block=True,
            condition_json={"window_hours": 24},
        ),
        FraudRule(
            name="Excessive PIN Failures",
            category=RuleCategory.AUTHENTICATION,
            rule_type="excessive_pin_failures",
            description="Repeated PIN failures shortly before this transaction.",
            severity="high",
            confidence=70,
            points=20,
            condition_json={"window_minutes": 30, "max_failures": 3},
        ),
        FraudRule(
            name="Excessive OTP Requests",
            category=RuleCategory.AUTHENTICATION,
            rule_type="excessive_otp_requests",
            description="Repeated OTP requests shortly before this transaction.",
            severity="medium",
            confidence=65,
            points=15,
            condition_json={"window_minutes": 30, "max_requests": 5},
        ),
        FraudRule(
            name="Blacklisted Receiver",
            category=RuleCategory.RECIPIENT,
            rule_type="blacklisted_receiver",
            description="Receiver account appears on the blacklist.",
            severity="critical",
            confidence=95,
            points=50,
            is_hard_block=True,
            condition_json={},
        ),
        FraudRule(
            name="Suspicious Beneficiary",
            category=RuleCategory.RECIPIENT,
            rule_type="suspicious_beneficiary",
            description="Receiver collecting funds from many distinct senders quickly — possible mule.",
            severity="high",
            confidence=75,
            points=30,
            condition_json={"min_distinct_senders": 10, "window_hours": 24},
        ),
    ]

    for rule in example_rules:
        exists = db.query(FraudRule).filter(FraudRule.rule_type == rule.rule_type).first()
        if not exists:
            db.add(rule)

    db.commit()
    print("Seed complete.")
finally:
    db.close()
