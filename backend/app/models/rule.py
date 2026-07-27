import uuid
from datetime import datetime

from sqlalchemy import Column, String, Integer, Boolean, DateTime, Enum, JSON
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models.enums import RuleCategory


class FraudRule(Base):
    """
    Configurable, versioned fraud detection rule.
    `condition_json` holds the machine-evaluable condition, e.g.:
      {"field": "amount", "operator": ">", "value": 5000}
      {"field": "tx_count_last_10_min", "operator": ">=", "value": 5}
    The rule engine (app/services/rule_engine.py) knows how to interpret
    each condition type per category.
    """
    __tablename__ = "fraud_rules"

    rule_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(150), nullable=False)
    category = Column(Enum(RuleCategory), nullable=False, index=True)
    rule_type = Column(String(100), nullable=False)  # e.g. "large_amount", "impossible_travel"
    description = Column(String(500), nullable=True)
    severity = Column(String(20), nullable=False, default="medium")  # low/medium/high/critical
    confidence = Column(Integer, nullable=False, default=70)  # 0-100
    points = Column(Integer, nullable=False, default=10)  # contribution to rule_score
    is_hard_block = Column(Boolean, default=False)  # bypasses scoring, blocks immediately
    is_active = Column(Boolean, default=True)
    cooldown_seconds = Column(Integer, default=0)  # min seconds before re-triggering per user
    version = Column(Integer, nullable=False, default=1)
    condition_json = Column(JSON, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
