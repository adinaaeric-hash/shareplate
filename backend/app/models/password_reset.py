from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import utc_now


class PasswordResetRequest(Base):
    """Someone who forgot their password asks for help; an administrator issues a temporary password."""
    __tablename__ = "PasswordResetRequests"

    OPEN = "OPEN"
    DONE = "DONE"
    DISMISSED = "DISMISSED"

    request_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False)
    status = Column(String(20), nullable=False, default=OPEN)
    created_at = Column(DateTime, nullable=False, default=utc_now)
    handled_at = Column(DateTime)
    handled_by = Column(Integer, ForeignKey("Users.user_id"))

    user = relationship("User", foreign_keys=[user_id])

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.status is None:
            self.status = self.OPEN
