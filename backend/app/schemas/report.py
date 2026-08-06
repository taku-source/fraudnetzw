import uuid
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    report_id: uuid.UUID
    report_type: str
    period_start: datetime
    period_end: datetime
    total_transactions: int
    total_blocked: int
    total_under_review: int
    total_approved: int
    avg_final_score: float
    top_rules: Optional[list[dict]] = None
    generated_at: datetime
