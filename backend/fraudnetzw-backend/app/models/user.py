import uuid
from datetime import datetime

from sqlalchemy import Column, String, Boolean, DateTime, Enum
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base
from app.models.enums import UserRole, AccountStatus


class SystemUser(Base):
    """
    Dashboard login accounts: Administrators and Fraud Analysts.
    NOT the same as `Customer` (mobile money account holders who transact).
    Distinguished by the `role` field (RBAC).
    """
    __tablename__ = "system_users"

    system_user_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    phone_number = Column(String(30), unique=True, nullable=True)
    department = Column(String(100), nullable=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.FRAUD_ANALYST)
    account_status = Column(Enum(AccountStatus), nullable=False, default=AccountStatus.ACTIVE)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
