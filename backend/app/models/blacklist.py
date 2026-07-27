import uuid
from datetime import datetime

from sqlalchemy import Column, String, DateTime

from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class BlacklistEntry(Base):
    __tablename__ = "blacklist"

    blacklist_id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entity_type = Column(String(30), nullable=False)  # phone_number, account, device, ip, national_id, bank_account
    entity_value = Column(String(150), nullable=False, index=True)
    reason = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
