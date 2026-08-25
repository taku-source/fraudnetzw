import uuid

from fastapi import APIRouter, Depends, HTTPException
from fastapi import UploadFile, File
import csv
import io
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


@router.post('/import-csv')
def import_customers_csv(file: UploadFile = File(...), db: Session = Depends(get_db), _user=Depends(analyst_or_admin)):
    """Import customers from a CSV file. Expected columns: full_name,phone_number,email,national_id,occupation
    Returns a summary with created_count and rows with errors.
    """
    content = file.file.read().decode('utf-8')
    reader = csv.DictReader(io.StringIO(content))
    created = []
    errors = []
    row_no = 1
    for row in reader:
        row_no += 1
        full_name = (row.get('full_name') or '').strip()
        phone = (row.get('phone_number') or '').strip()
        email = (row.get('email') or '').strip() or None
        national_id = (row.get('national_id') or '').strip() or None
        occupation = (row.get('occupation') or '').strip() or None

        if not full_name or not phone:
            errors.append({'row': row_no, 'error': 'missing full_name or phone_number'})
            continue

        # Check duplicates by phone or email
        exists = db.query(Customer).filter((Customer.phone_number == phone) | ((Customer.email != None) & (Customer.email == email))).first()
        if exists:
            errors.append({'row': row_no, 'error': 'customer with phone or email already exists'})
            continue

        try:
            payload = {
                'full_name': full_name,
                'phone_number': phone,
                'email': email,
                'national_id': national_id,
                'occupation': occupation,
            }
            customer = Customer(**payload)
            db.add(customer)
            db.flush()
            created.append({'row': row_no, 'user_id': str(customer.user_id)})
        except Exception as e:
            db.rollback()
            errors.append({'row': row_no, 'error': str(e)})
    # commit all created
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail='Could not commit created customers')

    return {'created_count': len(created), 'created': created, 'errors': errors}
