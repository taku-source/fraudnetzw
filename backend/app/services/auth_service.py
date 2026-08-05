from sqlalchemy.orm import Session

from app.models.user import SystemUser
from app.models.enums import AccountStatus
from app.core.security import hash_password, verify_password


def get_user_by_email(db: Session, email: str) -> SystemUser | None:
    return db.query(SystemUser).filter(SystemUser.email == email).first()


def create_system_user(db: Session, full_name: str, email: str, password: str,
                        phone_number: str | None, department: str | None, role) -> SystemUser:
    user = SystemUser(
        full_name=full_name,
        email=email,
        phone_number=phone_number,
        department=department,
        hashed_password=hash_password(password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_system_user(db: Session, user: SystemUser, **fields) -> SystemUser:
    for key, value in fields.items():
        if value is None:
            continue
        setattr(user, key, value)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def change_user_password(db: Session, user: SystemUser, new_password: str) -> SystemUser:
    user.hashed_password = hash_password(new_password)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def list_system_users(db: Session) -> list[SystemUser]:
    return db.query(SystemUser).order_by(SystemUser.full_name).all()


def authenticate_user(db: Session, email: str, password: str) -> SystemUser | None:
    user = get_user_by_email(db, email)
    if not user or not verify_password(password, user.hashed_password):
        return None
    if user.account_status != AccountStatus.ACTIVE:
        return None
    return user
