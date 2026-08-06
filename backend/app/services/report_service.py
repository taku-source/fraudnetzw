from datetime import date, datetime, timedelta
from typing import Optional
from collections import Counter

from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.transaction import Transaction
from app.models.rule_evaluation import RuleEvaluation
from app.models.enums import TransactionStatus


def _start_of_day(d: date) -> datetime:
    return datetime(d.year, d.month, d.day, 0, 0, 0)


def _end_of_day(d: date) -> datetime:
    return datetime(d.year, d.month, d.day, 23, 59, 59)


def _start_of_week(d: date) -> datetime:
    start = d - timedelta(days=d.weekday())
    return _start_of_day(start)


def _end_of_week(d: date) -> datetime:
    start = d - timedelta(days=d.weekday())
    end = start + timedelta(days=6)
    return _end_of_day(end)


def _start_of_month(d: date) -> datetime:
    return datetime(d.year, d.month, 1, 0, 0, 0)


def _end_of_month(d: date) -> datetime:
    if d.month == 12:
        next_month = date(d.year + 1, 1, 1)
    else:
        next_month = date(d.year, d.month + 1, 1)
    return _start_of_day(next_month) - timedelta(seconds=1)


def generate_daily_report(db: Session, report_date: date) -> dict:
    start = _start_of_day(report_date)
    end = _end_of_day(report_date)
    return _build_report(db, "daily", start, end, report_date.isoformat())


def generate_weekly_report(db: Session, week_start: date) -> dict:
    start = _start_of_week(week_start)
    end = _end_of_week(week_start)
    return _build_report(db, "weekly", start, end, week_start.isoformat())


def generate_monthly_report(db: Session, month: date) -> dict:
    start = _start_of_month(month)
    end = _end_of_month(month)
    return _build_report(db, "monthly", start, end, month.isoformat())


def _build_report(db: Session, report_type: str, start: datetime, end: datetime, period_label: str) -> dict:
    txs = db.query(Transaction).filter(Transaction.timestamp >= start, Transaction.timestamp <= end).all()
    total = len(txs)
    blocked = sum(1 for t in txs if t.status == TransactionStatus.BLOCKED)
    under_review = sum(1 for t in txs if t.status == TransactionStatus.UNDER_REVIEW)
    approved = sum(1 for t in txs if t.status == TransactionStatus.APPROVED)
    avg_score = round(sum(t.final_score for t in txs) / total, 2) if total else 0.0

    rule_counts = Counter()
    for tx in txs:
        evals = db.query(RuleEvaluation).filter(RuleEvaluation.transaction_id == tx.transaction_id, RuleEvaluation.triggered == True).all()  # noqa: E712
        for ev in evals:
            rule_counts[ev.rule_id] += 1

    top_rules = [{"rule_id": str(rid), "trigger_count": count} for rid, count in rule_counts.most_common(5)]

    return {
        "report_type": report_type,
        "period_start": start,
        "period_end": end,
        "period_label": period_label,
        "total_transactions": total,
        "total_blocked": blocked,
        "total_under_review": under_review,
        "total_approved": approved,
        "avg_final_score": avg_score,
        "top_rules": top_rules,
    }
