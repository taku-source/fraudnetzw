from datetime import date, datetime as dt
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import SystemUser
from app.models.enums import UserRole
from app.schemas.report import ReportOut
from app.services.report_service import generate_daily_report, generate_weekly_report, generate_monthly_report
from app.core.deps import require_role

router = APIRouter(prefix="/api/reports", tags=["Reports"])

analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)


def _now() -> dt:
    return dt.utcnow()


@router.get("/daily", response_model=ReportOut)
def daily_report(
    report_date: date = Query(...),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    data = generate_daily_report(db, report_date)
    return ReportOut(
        report_id=uuid4(),
        **data,
        generated_at=_now(),
    )


@router.get("/weekly", response_model=ReportOut)
def weekly_report(
    week_start: date = Query(...),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    data = generate_weekly_report(db, week_start)
    return ReportOut(
        report_id=uuid4(),
        **data,
        generated_at=_now(),
    )


@router.get("/monthly", response_model=ReportOut)
def monthly_report(
    month: date = Query(...),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    data = generate_monthly_report(db, month)
    return ReportOut(
        report_id=uuid4(),
        **data,
        generated_at=_now(),
    )
