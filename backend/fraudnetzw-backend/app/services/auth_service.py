from sqlalchemy.orm import Session

from app.models.user import SystemUser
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


def authenticate_user(db: Session, email: str, password: str) -> SystemUser | None:
    user = get_user_by_email(db, email)
    if not user or not verify_password(password, user.hashed_password):
        return None
    return user
