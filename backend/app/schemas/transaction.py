import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import TransactionStatus


class TransactionCreate(BaseModel):
    sender_id: uuid.UUID
    receiver_id: uuid.UUID
    amount: float = Field(gt=0, description="Transaction amount must be greater than zero")
    currency: str = "USD"
    device_id: Optional[uuid.UUID] = None
    ip_address: Optional[str] = None
    location: Optional[str] = None


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    transaction_id: uuid.UUID
    sender_id: uuid.UUID
    receiver_id: uuid.UUID
    amount: float
    currency: str
    timestamp: datetime
    device_id: Optional[uuid.UUID] = None
    ip_address: Optional[str] = None
    location: Optional[str] = None
    rule_score: float
    behaviour_score: float
    ml_score: float
    graph_score: float
    final_score: float
    status: TransactionStatus
    decision_reason: Optional[str] = None


class RuleEvaluationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    evaluation_id: uuid.UUID
    rule_id: uuid.UUID
    rule_version: int
    triggered: bool
    points_awarded: int
    explanation: Optional[str] = None


class LayerEvaluationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    evaluation_id: uuid.UUID
    layer_name: str
    score: float
    explanation: Optional[str] = None
    created_at: datetime


class TransactionDecisionOut(BaseModel):
    """Full explainable response returned right after a transaction is evaluated."""
    transaction: TransactionOut
    rule_evaluations: list[RuleEvaluationOut]
    layer_evaluations: list[LayerEvaluationOut]
