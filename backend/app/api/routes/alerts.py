import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc

from app.database import get_db
from app.models.alert import Alert
from app.models.transaction import Transaction
from app.models.enums import AlertStatus, AlertPriority, UserRole, TransactionStatus
from app.schemas.alert import AlertCreate, AlertUpdate, AlertOut
from app.core.deps import require_role

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])

analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)
admin_only = require_role(UserRole.ADMINISTRATOR)


@router.get("", response_model=list[AlertOut])
def list_alerts(
    status_filter: Optional[AlertStatus] = Query(None, alias='status'),
    priority_filter: Optional[AlertPriority] = Query(None, alias='priority'),
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    query = db.query(Alert)
    if status_filter:
        query = query.filter(Alert.status == status_filter)
    if priority_filter:
        query = query.filter(Alert.priority == priority_filter)
    return query.order_by(desc(Alert.created_at)).all()


@router.get("/pending", response_model=list[AlertOut])
def list_pending_alerts(
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    return (
        db.query(Alert)
        .filter(Alert.status.in_([AlertStatus.OPEN, AlertStatus.ASSIGNED, AlertStatus.INVESTIGATING]))
        .order_by(desc(Alert.created_at))
        .all()
    )


@router.get("/{alert_id}", response_model=AlertOut)
def get_alert(
    alert_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    alert = db.query(Alert).filter(Alert.alert_id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@router.patch("/{alert_id}", response_model=AlertOut)
def update_alert(
    alert_id: uuid.UUID,
    payload: AlertUpdate,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    alert = db.query(Alert).filter(Alert.alert_id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(alert, field, value)

    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


@router.post("", response_model=AlertOut, status_code=201)
def create_alert(
    payload: AlertCreate,
    db: Session = Depends(get_db),
    _user=Depends(analyst_or_admin),
):
    tx = db.query(Transaction).filter(Transaction.transaction_id == payload.transaction_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")

    alert = Alert(**payload.model_dump())
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


@router.delete("/{alert_id}", status_code=204)
def delete_alert(
    alert_id: uuid.UUID,
    db: Session = Depends(get_db),
    _user=Depends(admin_only),
):
    alert = db.query(Alert).filter(Alert.alert_id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    db.delete(alert)
    db.commit()
