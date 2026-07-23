import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.customer import Customer
from app.models.enums import UserRole
from app.schemas.customer import CustomerCreate, CustomerOut
from app.core.deps import require_role

router = APIRouter(prefix="/api/customers", tags=["Customers"])

analyst_or_admin = require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)


@router.post("", response_model=CustomerOut, status_code=201)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    customer = Customer(**payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("", response_model=list[CustomerOut])
def list_customers(db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    return db.query(Customer).order_by(Customer.created_at.desc()).limit(200).all()


@router.get("/{user_id}", response_model=CustomerOut)
def get_customer(user_id: uuid.UUID, db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    customer = db.query(Customer).filter(Customer.user_id == user_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer
