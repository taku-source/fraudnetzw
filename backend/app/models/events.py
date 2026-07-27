import uuid
from datetime import datetime

from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class SimSwapEvent(Base):
    __tablename__ = "sim_swap_events"

    event_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("customers.user_id"), nullable=False, index=True)
    swapped_at = Column(DateTime, default=datetime.utcnow)


class AuthenticationEvent(Base):
    __tablename__ = "authentication_events"

    event_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("customers.user_id"), nullable=False, index=True)
    event_type = Column(String(50), nullable=False)  # pin_failure, otp_request, otp_failure, login
    occurred_at = Column(DateTime, default=datetime.utcnow)
