from app.database import SessionLocal
from app.models.user import SystemUser
from app.models.enums import UserRole, AccountStatus
from app.core.security import hash_password
try:
    import bcrypt as _bcrypt
except Exception:
    _bcrypt = None

EMAIL = 'admin@fraudnetzw.co.zw'
PASSWORD = 'drowssap'
FULL_NAME = 'Admin'


def main():
    db = SessionLocal()
    user = db.query(SystemUser).filter(SystemUser.email == EMAIL).first()
    if user:
        print('User already exists:', EMAIL)
        # compute hashed password same way as creation branch
        if _bcrypt is not None:
            try:
                pb = PASSWORD.encode('utf-8')
            except Exception:
                pb = str(PASSWORD).encode('utf-8', 'ignore')
            if len(pb) > 72:
                pb = pb[:72]
            hashed = _bcrypt.hashpw(pb, _bcrypt.gensalt()).decode()
        else:
            hashed = hash_password(PASSWORD)
        user.hashed_password = hashed
        user.role = UserRole.ADMINISTRATOR
        user.account_status = AccountStatus.ACTIVE
        db.add(user)
        db.commit()
        print('Updated password and role for existing admin.')
        return

    # Prefer direct bcrypt.hashpw to avoid passlib/backends issues seen in some envs
    if _bcrypt is not None:
        try:
            pb = PASSWORD.encode('utf-8')
        except Exception:
            pb = str(PASSWORD).encode('utf-8', 'ignore')
        if len(pb) > 72:
            pb = pb[:72]
        hashed = _bcrypt.hashpw(pb, _bcrypt.gensalt()).decode()
    else:
        hashed = hash_password(PASSWORD)
    user = SystemUser(
        full_name=FULL_NAME,
        email=EMAIL,
        phone_number=None,
        department=None,
        hashed_password=hashed,
        role=UserRole.ADMINISTRATOR,
        account_status=AccountStatus.ACTIVE,
    )
    db.add(user)
    db.commit()
    print('Created admin user:', EMAIL)


if __name__ == '__main__':
    main()
