from sqlalchemy import select, func

from app.models import Notification


class NotificationRepository:
    def __init__(self, db):
        self.db = db

    def add(self, notification):
        self.db.add(notification)
        self.db.flush()
        return notification

    def list_for_user(self, user_id, limit=50):
        stmt = (select(Notification).where(Notification.user_id == user_id)
                .order_by(Notification.created_at.desc(), Notification.notification_id.desc()).limit(limit))
        return list(self.db.scalars(stmt))

    def unread_count(self, user_id):
        stmt = select(func.count()).select_from(Notification).where(
            Notification.user_id == user_id, Notification.is_read == False)  # noqa: E712
        return self.db.scalar(stmt)

    def get_for_user(self, notification_id, user_id):
        stmt = select(Notification).where(Notification.notification_id == notification_id,
                                          Notification.user_id == user_id)
        return self.db.scalar(stmt)

    def exists(self, user_id, type_, message):
        stmt = select(Notification.notification_id).where(
            Notification.user_id == user_id, Notification.type == type_, Notification.message == message)
        return self.db.scalar(stmt) is not None
