import uuid
from datetime import datetime

from sqlalchemy import Column, String, DateTime, Enum
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models.enums import AccountStatus, RiskLevel


class Customer(Base):
    """
    Mobile money account holders — the parties who send/receive
    transactions. Separate from SystemUser (dashboard login accounts).
    """
    __tablename__ = "customers"

    user_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name = Column(String(150), nullable=False)
    phone_number = Column(String(30), unique=True, nullable=False, index=True)
    email = Column(String(150), unique=True, nullable=True)
    national_id = Column(String(50), unique=True, nullable=True)
    occupation = Column(String(100), nullable=True)
    account_status = Column(Enum(AccountStatus), nullable=False, default=AccountStatus.ACTIVE)
    risk_level = Column(Enum(RiskLevel), nullable=False, default=RiskLevel.LOW)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
