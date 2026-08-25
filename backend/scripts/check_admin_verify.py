from app.database import SessionLocal
from app.models.user import SystemUser
from app.core.security import verify_password

EMAIL = 'admin@fraudnetzw.co.zw'
PW = 'adminadmin'

def main():
    db = SessionLocal()
    user = db.query(SystemUser).filter(SystemUser.email == EMAIL).first()
    print('found', bool(user))
    if user:
        print('hash:', user.hashed_password)
        print('verify:', verify_password(PW, user.hashed_password))

if __name__ == '__main__':
    main()
