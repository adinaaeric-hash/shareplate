import math

from app.config import EXPIRY_REMINDER_HOURS
from app.exceptions import NotFoundError
from app.models import ExpiryNotification
from app.models.common import utc_now
from app.repositories.listing_repository import ListingRepository
from app.repositories.notification_repository import NotificationRepository


class NotificationService:
    def __init__(self, db):
        self.db = db
        self.repo = NotificationRepository(db)

    def notify(self, notification):
        return self.repo.add(notification)

    def list_for(self, user, limit=50):
        return self.repo.list_for_user(user.user_id, limit)

    def unread_count(self, user):
        return self.repo.unread_count(user.user_id)

    def mark_read(self, user, notification_id):
        notification = self.repo.get_for_user(notification_id, user.user_id)
        if notification is None:
            raise NotFoundError("Notification not found.")
        notification.mark_read()
        self.db.commit()
        return notification

    def send_expiry_reminders(self, now=None):
        """FR-46: warn donor and NGO when food with active allocations is close to expiry."""
        now = now or utc_now()
        sent = 0
        for listing in ListingRepository(self.db).with_active_allocations_expiring(now, EXPIRY_REMINDER_HOURS):
            hours_left = max(1, math.ceil((listing.expires_at - now).total_seconds() / 3600))
            recipients = {listing.donor_id}
            for request in listing.requests:
                if request.allocation is not None and request.allocation.status == "ACTIVE":
                    recipients.add(request.organization.user_id)
            for user_id in recipients:
                note = ExpiryNotification(user_id, food_name=listing.food_name, hours_left=hours_left)
                if not self.repo.exists(user_id, "EXPIRY", note.message):
                    self.repo.add(note)
                    sent += 1
        if sent:
            self.db.commit()
        return sent
