from app.database import SessionLocal
from app.models.user import SystemUser

EMAIL = 'admin@fraudnetzw.co.zw'
NEW_HASH = b"$2b$12$.XdslH5d3IWgncWidVP3..32BsQhjEwVmkstK4sPagBufXNBUhIi6".decode()

if __name__ == '__main__':
    db = SessionLocal()
    user = db.query(SystemUser).filter(SystemUser.email == EMAIL).first()
    if not user:
        print('No such user:', EMAIL)
    else:
        user.hashed_password = NEW_HASH
        db.add(user)
        db.commit()
        print('Updated hashed_password for', EMAIL)
