import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, ConfigDict

from app.models.enums import UserRole, AccountStatus


class SystemUserCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone_number: Optional[str] = None
    department: Optional[str] = None
    password: str
    role: UserRole = UserRole.FRAUD_ANALYST


class SystemUserUpdate(BaseModel):
    full_name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone_number: Optional[str] = None
    department: Optional[str] = None


class PasswordUpdate(BaseModel):
    current_password: str
    new_password: str


class SystemUserStatusUpdate(BaseModel):
    account_status: AccountStatus


class SystemUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    system_user_id: uuid.UUID
    full_name: str
    email: EmailStr
    phone_number: Optional[str] = None
    department: Optional[str] = None
    role: UserRole
    account_status: AccountStatus
    created_at: datetime
