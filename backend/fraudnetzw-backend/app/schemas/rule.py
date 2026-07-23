import uuid
from datetime import datetime
from typing import Optional, Any

from pydantic import BaseModel, ConfigDict

from app.models.enums import RuleCategory


class FraudRuleCreate(BaseModel):
    name: str
    category: RuleCategory
    rule_type: str
    description: Optional[str] = None
    severity: str = "medium"
    confidence: int = 70
    points: int = 10
    is_hard_block: bool = False
    is_active: bool = True
    cooldown_seconds: int = 0
    condition_json: dict[str, Any]


class FraudRuleUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    severity: Optional[str] = None
    confidence: Optional[int] = None
    points: Optional[int] = None
    is_hard_block: Optional[bool] = None
    is_active: Optional[bool] = None
    cooldown_seconds: Optional[int] = None
    condition_json: Optional[dict[str, Any]] = None
    # updating condition/points bumps the version automatically in the service layer


class FraudRuleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    rule_id: uuid.UUID
    name: str
    category: RuleCategory
    rule_type: str
    description: Optional[str] = None
    severity: str
    confidence: int
    points: int
    is_hard_block: bool
    is_active: bool
    cooldown_seconds: int
    version: int
    condition_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime
