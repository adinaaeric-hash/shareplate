from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from app.database import Base
from app.models.common import utc_now


class AuditLog(Base):
    """One line per important administrator action: who did what, to whom, and when."""
    __tablename__ = "AuditLogs"

    log_id = Column(Integer, primary_key=True, autoincrement=True)
    actor_id = Column(Integer, ForeignKey("Users.user_id"))
    actor_name = Column(String(100), nullable=False)      # kept as text so the log stays readable later
    action = Column(String(50), nullable=False)
    target = Column(String(200))
    detail = Column(String(300))
    created_at = Column(DateTime, nullable=False, default=utc_now)
