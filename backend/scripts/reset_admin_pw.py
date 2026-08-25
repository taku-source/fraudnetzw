from app.database import SessionLocal
from app.services.auth_service import get_user_by_email, change_user_password

EMAIL = 'admin@fraudnetzw.co.zw'
NEW_PW = 'adminadmin'

if __name__ == '__main__':
    db = SessionLocal()
    user = get_user_by_email(db, EMAIL)
    if not user:
        print('No such user:', EMAIL)
    else:
        change_user_password(db, user, NEW_PW)
        print('Password updated for', EMAIL)
