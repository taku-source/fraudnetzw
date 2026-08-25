from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
import uuid

from app.database import get_db
from app.schemas.auth import Token
from app.schemas.user import (
    SystemUserCreate,
    SystemUserOut,
    SystemUserUpdate,
    PasswordUpdate,
    SystemUserStatusUpdate,
)
from app.services.auth_service import (
    authenticate_user,
    create_system_user,
    get_user_by_email,
    update_system_user,
    change_user_password,
    list_system_users,
)
from app.core.security import create_access_token, verify_password
from app.core.deps import require_role
from app.models.user import SystemUser
from app.models.enums import UserRole, AccountStatus

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", response_model=SystemUserOut, status_code=status.HTTP_201_CREATED)
def register(
    payload: SystemUserCreate,
    db: Session = Depends(get_db),
):
    """
    Public self-registration endpoint.
    Always creates a FRAUD_ANALYST account — the role field in the
    payload is intentionally ignored so that nobody can self-promote
    to administrator. Admins must be created directly in the database.
    """
    if get_user_by_email(db, payload.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    user = create_system_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        phone_number=payload.phone_number,
        department=payload.department,
        role=UserRole.FRAUD_ANALYST,   # always analyst — never trust client-supplied role
    )
    return user


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # authenticate_user raises HTTPException with the exact reason:
    #   401 → wrong email / password
    #   403 → account suspended or disabled
    user = authenticate_user(db, form_data.username, form_data.password)
    token = create_access_token(data={"sub": str(user.system_user_id), "role": user.role.value})
    return Token(access_token=token)


@router.get("/me", response_model=SystemUserOut)
def read_current_user(current_user=Depends(require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST))):
    return current_user


@router.patch("/me", response_model=SystemUserOut)
def update_current_user(
    payload: SystemUserUpdate,
    current_user=Depends(require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)),
    db: Session = Depends(get_db),
):
    if payload.email and payload.email != current_user.email:
        if get_user_by_email(db, payload.email):
            raise HTTPException(status_code=400, detail="Email already registered")
    user = update_system_user(
        db,
        current_user,
        full_name=payload.full_name,
        email=payload.email,
        phone_number=payload.phone_number,
        department=payload.department,
    )
    return user


@router.patch("/me/password", response_model=SystemUserOut)
def update_current_password(
    payload: PasswordUpdate,
    current_user=Depends(require_role(UserRole.ADMINISTRATOR, UserRole.FRAUD_ANALYST)),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user = change_user_password(db, current_user, payload.new_password)
    return user


@router.get("/users", response_model=list[SystemUserOut])
def list_users(
    current_user=Depends(require_role(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
):
    return list_system_users(db)


@router.patch("/users/{user_id}/status", response_model=SystemUserOut)
def update_user_status(
    user_id: uuid.UUID,
    payload: SystemUserStatusUpdate,
    current_user=Depends(require_role(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
):
    import uuid as _uuid
    try:
        parsed_id = _uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid user ID format")

    user = db.query(SystemUser).filter(SystemUser.system_user_id == parsed_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.role != UserRole.FRAUD_ANALYST:
        raise HTTPException(status_code=403, detail="Only Fraud Analyst accounts can be managed this way")
    if str(user.system_user_id) == str(current_user.system_user_id):
        raise HTTPException(status_code=403, detail="You cannot change your own account status")
    if payload.account_status not in (AccountStatus.ACTIVE, AccountStatus.SUSPENDED, AccountStatus.DISABLED):
        raise HTTPException(status_code=400, detail="Invalid account status")
    user.account_status = payload.account_status
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=SystemUserOut)
def admin_update_user(
    user_id: uuid.UUID,
    payload: SystemUserUpdate,
    current_user=Depends(require_role(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
):
    user = db.query(SystemUser).filter(SystemUser.system_user_id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    if payload.email and payload.email != user.email:
        if get_user_by_email(db, payload.email):
            raise HTTPException(status_code=400, detail="Email already registered")

    updated = update_system_user(
        db,
        user,
        full_name=payload.full_name,
        email=payload.email,
        phone_number=payload.phone_number,
        department=payload.department,
    )
    return updated


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_user(
    user_id: uuid.UUID,
    current_user=Depends(require_role(UserRole.ADMINISTRATOR)),
    db: Session = Depends(get_db),
):
    if current_user.system_user_id == user_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account.")
    user = db.query(SystemUser).filter(SystemUser.system_user_id == user_id).first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
