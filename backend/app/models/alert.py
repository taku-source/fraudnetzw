import uuid
from datetime import datetime

from sqlalchemy import Column, String, DateTime, ForeignKey, Enum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.enums import AlertPriority, AlertStatus


class Alert(Base):
    __tablename__ = "alerts"

    alert_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.transaction_id"), nullable=False, index=True)
    priority = Column(Enum(AlertPriority), nullable=False, default=AlertPriority.MEDIUM)
    status = Column(Enum(AlertStatus), nullable=False, default=AlertStatus.OPEN)
    assigned_to = Column(UUID(as_uuid=True), ForeignKey("system_users.system_user_id"), nullable=True)
    investigation_notes = Column(String(2000), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    transaction = relationship("Transaction")
    analyst = relationship("SystemUser")
