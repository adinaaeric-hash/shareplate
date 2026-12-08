from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import utc_now


class Notification(Base):
    """Abstract base: every notification type builds its own message text."""

    __tablename__ = "Notifications"

    notification_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False)
    type = Column(String(30), nullable=False)
    message = Column(String(300), nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    user = relationship("User", back_populates="notifications")

    __mapper_args__ = {"polymorphic_on": type}

    def __init__(self, user_id, **data):
        super().__init__(user_id=user_id)
        self.message_data = data          # values used to build the message
        self.is_read = False
        self.message = self.get_message()

    def get_message(self):
        raise NotImplementedError("Each notification type must build its own message.")

    def get_type(self):
        return self.type

    def mark_read(self):
        self.is_read = True


class RequestNotification(Notification):
    """Sent to a donor when an NGO requests their food."""
    __mapper_args__ = {"polymorphic_identity": "REQUEST"}

    def get_message(self):
        d = self.message_data
        return f"{d['ngo_name']} requested {d['quantity']} boxes of {d['food_name']}."


class ApprovalNotification(Notification):
    """Sent to an NGO when its request is approved."""
    __mapper_args__ = {"polymorphic_identity": "APPROVAL"}

    def get_message(self):
        d = self.message_data
        return f"Your request for {d['quantity']} boxes of {d['food_name']} was approved."


class RejectionNotification(Notification):
    """Sent to an NGO when its request is rejected."""
    __mapper_args__ = {"polymorphic_identity": "REJECTION"}

    def get_message(self):
        d = self.message_data
        reason = d.get("reason") or "no reason given"
        return f"Your request for {d['food_name']} was rejected ({reason})."


class ExpiryNotification(Notification):
    """Sent when a listing with active allocations is close to expiry."""
    __mapper_args__ = {"polymorphic_identity": "EXPIRY"}

    def get_message(self):
        d = self.message_data
        return f"{d['food_name']} expires in {d['hours_left']} hour(s)."


class SystemNotification(Notification):
    """Plain message from the system, for example admin decisions."""
    __mapper_args__ = {"polymorphic_identity": "SYSTEM"}

    def get_message(self):
        return self.message_data["message"]
