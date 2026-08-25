import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, ConfigDict

from app.models.enums import AccountStatus, RiskLevel


class CustomerCreate(BaseModel):
    full_name: str
    phone_number: str
    email: Optional[EmailStr] = None
    national_id: Optional[str] = None
    occupation: Optional[str] = None


class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    full_name: str
    phone_number: str
    email: Optional[EmailStr] = None
    national_id: Optional[str] = None
    occupation: Optional[str] = None
    account_status: AccountStatus
    risk_level: RiskLevel
    created_at: datetime
