from datetime import datetime, timedelta
from typing import Optional

from jose import jwt, JWTError
from passlib.context import CryptContext
try:
    import bcrypt as _bcrypt_backend
except Exception:
    _bcrypt_backend = None

from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    # bcrypt has a 72-byte input limit; truncate deterministically to avoid
    # backend errors when users supply long passwords. This must be applied
    # consistently for both hashing and verification.
    try:
        b = password.encode('utf-8')
    except Exception:
        b = str(password).encode('utf-8', 'ignore')
    if len(b) > 72:
        password = b[:72].decode('utf-8', 'ignore')
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    # Try direct bcrypt backend first (works even if passlib's detection is flaky)
    try:
        if _bcrypt_backend is not None:
            try:
                pb = plain_password.encode('utf-8') if isinstance(plain_password, str) else plain_password
            except Exception:
                pb = str(plain_password).encode('utf-8', 'ignore')
            hb = hashed_password.encode('utf-8')
            # bcrypt enforces 72-byte input; truncate deterministically
            if len(pb) > 72:
                pb = pb[:72]
            if _bcrypt_backend.checkpw(pb, hb):
                return True
    except Exception:
        # fallthrough to passlib verification
        pass

    try:
        try:
            b = plain_password.encode('utf-8')
        except Exception:
            b = str(plain_password).encode('utf-8', 'ignore')
        if len(b) > 72:
            plain_password = b[:72].decode('utf-8', 'ignore')
        return pwd_context.verify(plain_password, hashed_password)
    except Exception:
        return False


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None
