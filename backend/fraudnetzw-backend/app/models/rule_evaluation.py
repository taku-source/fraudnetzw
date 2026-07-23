import uuid
from datetime import datetime

from sqlalchemy import Column, String, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


class RuleEvaluation(Base):
    """
    Explainable AI audit record: one row per rule evaluated against a
    transaction, whether it triggered or not, and why.
    """
    __tablename__ = "rule_evaluations"

    evaluation_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.transaction_id"), nullable=False, index=True)
    rule_id = Column(UUID(as_uuid=True), ForeignKey("fraud_rules.rule_id"), nullable=False, index=True)
    rule_version = Column(Integer, nullable=False)
    triggered = Column(Boolean, nullable=False, default=False)
    points_awarded = Column(Integer, default=0)
    explanation = Column(String(1000), nullable=True)
    evaluated_at = Column(DateTime, default=datetime.utcnow)

    transaction = relationship("Transaction")
    rule = relationship("FraudRule")
