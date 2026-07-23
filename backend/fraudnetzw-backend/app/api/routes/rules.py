import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.rule import FraudRule
from app.models.enums import UserRole
from app.schemas.rule import FraudRuleCreate, FraudRuleUpdate, FraudRuleOut
from app.core.deps import require_role

router = APIRouter(prefix="/api/rules", tags=["Fraud Rules"])

admin_only = require_role(UserRole.ADMINISTRATOR)
analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)


@router.post("", response_model=FraudRuleOut, status_code=201)
def create_rule(payload: FraudRuleCreate, db: Session = Depends(get_db), _admin=Depends(admin_only)):
    rule = FraudRule(**payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.get("", response_model=list[FraudRuleOut])
def list_rules(db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    return db.query(FraudRule).order_by(FraudRule.category, FraudRule.name).all()


@router.get("/{rule_id}", response_model=FraudRuleOut)
def get_rule(rule_id: uuid.UUID, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    rule = db.query(FraudRule).filter(FraudRule.rule_id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    return rule


@router.patch("/{rule_id}", response_model=FraudRuleOut)
def update_rule(
    rule_id: uuid.UUID,
    payload: FraudRuleUpdate,
    db: Session = Depends(get_db),
    _admin=Depends(admin_only),
):
    rule = db.query(FraudRule).filter(FraudRule.rule_id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")

    update_data = payload.model_dump(exclude_unset=True)
    condition_or_points_changed = "condition_json" in update_data or "points" in update_data

    for field, value in update_data.items():
        setattr(rule, field, value)

    if condition_or_points_changed:
        rule.version += 1  # rule versioning: logic changes bump the version

    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/{rule_id}", status_code=204)
def disable_rule(rule_id: uuid.UUID, db: Session = Depends(get_db), _admin=Depends(admin_only)):
    """Rules are disabled, never hard-deleted, to preserve the audit trail of past evaluations."""
    rule = db.query(FraudRule).filter(FraudRule.rule_id == rule_id).first()
    if not rule:
        raise HTTPException(status_code=404, detail="Rule not found")
    rule.is_active = False
    db.commit()
