from app.database import SessionLocal
from app.models.user import SystemUser

EMAIL = 'admin@fraudnetzw.co.zw'

def main():
    db = SessionLocal()
    user = db.query(SystemUser).filter(SystemUser.email == EMAIL).first()
    if not user:
        print('NOUSER')
        return
    print('email:', user.email)
    print('status:', user.account_status)
    print('role:', user.role)

if __name__ == '__main__':
    main()
