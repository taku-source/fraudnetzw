import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.database import Base, get_db
from app.models.user import SystemUser
from app.models.rule import FraudRule
from app.models.enums import UserRole, RuleCategory, AccountStatus
from app.core.security import hash_password

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

app.dependency_overrides[get_db] = lambda: next(override_get_db())

import app.database as db_module
db_module.engine = engine
db_module.SessionLocal = TestingSessionLocal


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


def seed_rules(db):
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
    ]
    for rule in example_rules:
        exists = db.query(FraudRule).filter(FraudRule.rule_type == rule.rule_type).first()
        if not exists:
            db.add(rule)


@pytest.fixture(scope="function")
def client():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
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
        db.commit()
    seed_rules(db)
    db.commit()
    db.close()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)
    app.dependency_overrides.clear()


@pytest.fixture
def admin_token(client: TestClient):
    response = client.post(
        "/api/auth/login",
        data={"username": "admin@fraudnetzw.co.zw", "password": "ChangeMe123!"},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture
def analyst_token(client: TestClient):
    db = TestingSessionLocal()
    user = SystemUser(
        full_name="Test Analyst",
        email="analyst@fraudnetzw.co.zw",
        phone_number="+263771234568",
        department="Fraud Ops",
        hashed_password=hash_password("Analyst123!"),
        role=UserRole.FRAUD_ANALYST,
    )
    db.add(user)
    db.commit()
    db.close()
    response = client.post(
        "/api/auth/login",
        data={"username": "analyst@fraudnetzw.co.zw", "password": "Analyst123!"},
    )
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


@pytest.fixture
def auth_headers(admin_token: str):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def analyst_headers(analyst_token: str):
    return {"Authorization": f"Bearer {analyst_token}"}
