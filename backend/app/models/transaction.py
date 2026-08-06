import uuid
from datetime import datetime

from sqlalchemy import Column, String, Float, Integer, DateTime, ForeignKey, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.enums import TransactionStatus


class Transaction(Base):
    __tablename__ = "transactions"

    transaction_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id = Column(UUID(as_uuid=True), ForeignKey("customers.user_id"), nullable=False, index=True)
    receiver_id = Column(UUID(as_uuid=True), ForeignKey("customers.user_id"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), nullable=False, default="USD")
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    device_id = Column(UUID(as_uuid=True), ForeignKey("devices.device_id"), nullable=True)
    ip_address = Column(String(45), nullable=True)
    location = Column(String(150), nullable=True)  # e.g. "Harare, ZW" or "lat,lng"

    # Layer scores (0-100 each), populated as each layer runs
    rule_score = Column(Float, default=0.0)
    behaviour_score = Column(Float, default=0.0)
    ml_score = Column(Float, default=0.0)
    graph_score = Column(Float, default=0.0)

    status = Column(Enum(TransactionStatus), nullable=False, default=TransactionStatus.UNDER_REVIEW, index=True)
    decision_reason = Column(String(1000), nullable=True)
    final_score = Column(Float, default=0.0, index=True)

    sender = relationship("Customer", foreign_keys=[sender_id])
    receiver = relationship("Customer", foreign_keys=[receiver_id])
    device = relationship("Device")
