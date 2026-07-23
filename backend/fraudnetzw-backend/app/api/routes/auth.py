from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import Token
from app.schemas.user import SystemUserCreate, SystemUserOut
from app.services.auth_service import authenticate_user, create_system_user, get_user_by_email
from app.core.security import create_access_token
from app.core.deps import require_role
from app.models.enums import UserRole

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=SystemUserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: SystemUserCreate,
    db: Session = Depends(get_db),
    # Only an existing administrator can create new dashboard accounts.
    _admin=Depends(require_role(UserRole.ADMINISTRATOR)),
):
    if get_user_by_email(db, payload.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = create_system_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        phone_number=payload.phone_number,
        department=payload.department,
        role=payload.role,
    )
    return user


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = create_access_token(data={"sub": str(user.system_user_id), "role": user.role.value})
    return Token(access_token=token)


@router.get("/me", response_model=SystemUserOut)
def read_current_user(current_user=Depends(require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST))):
    return current_user
