import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from app.models.enums import AlertPriority, AlertStatus


class AlertCreate(BaseModel):
    transaction_id: uuid.UUID
    priority: AlertPriority = AlertPriority.MEDIUM
    assigned_to: Optional[uuid.UUID] = None
    investigation_notes: Optional[str] = None


class AlertUpdate(BaseModel):
    status: Optional[AlertStatus] = None
    priority: Optional[AlertPriority] = None
    assigned_to: Optional[uuid.UUID] = None
    investigation_notes: Optional[str] = None


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    alert_id: uuid.UUID
    transaction_id: uuid.UUID
    priority: AlertPriority
    status: AlertStatus
    assigned_to: Optional[uuid.UUID] = None
    investigation_notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
