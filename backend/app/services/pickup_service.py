import hmac

from app.exceptions import AuthorizationError, NotFoundError, ValidationError
from app.models import SystemNotification
from app.repositories.pickup_repository import PickupRepository
from app.services.notification_service import NotificationService
from app.validators import validate_pickup_code

VALID_STATUSES = {"SCHEDULED", "READY", "COLLECTED", "CANCELLED"}
MAX_CODE_TRIES = 5


class PickupService:
    def __init__(self, db):
        self.db = db
        self.repo = PickupRepository(db)
        self.notifications = NotificationService(db)

    def list_for(self, user):
        if user.role == "DONOR":
            return self.repo.list_for_donor(user.user_id)
        if user.organization is None:
            return []
        pickups = self.repo.list_for_org(user.organization.org_id)
        changed = False
        for pickup in pickups:                  # pickups approved before codes existed get one now
            if pickup.status in ("SCHEDULED", "READY") and not pickup.pickup_code:
                pickup.issue_code()
                changed = True
        if changed:
            self.db.commit()
        return pickups

    def _check_code(self, pickup, code):
        """The donor proves the food was really handed over by typing the NGO's 4-digit code."""
        code = validate_pickup_code(code)
        if hmac.compare_digest(code, pickup.pickup_code):
            return
        pickup.code_attempts = (pickup.code_attempts or 0) + 1
        if pickup.code_attempts >= MAX_CODE_TRIES:
            pickup.issue_code()
            self.notifications.notify(SystemNotification(
                pickup.allocation.request.organization.user_id,
                message="A wrong pickup code was entered too many times, so a new code was issued. Please check your pickups."))
            self.db.commit()
            raise ValidationError("Too many wrong codes. The NGO has been given a new code.", {"field": "code"})
        left = MAX_CODE_TRIES - pickup.code_attempts
        self.db.commit()
        raise ValidationError(f"That code is not right. {left} {'try' if left == 1 else 'tries'} left.", {"field": "code"})

    def update_status(self, donor, pickup_id, status, code=None):
        pickup = self.repo.get(pickup_id)
        if pickup is None:
            raise NotFoundError("Pickup not found.")
        if pickup.allocation.request.listing.donor_id != donor.user_id:
            raise AuthorizationError("You can only update pickups for your own listings.")
        status = (status or "").upper()
        if status not in VALID_STATUSES:
            raise ValidationError("Status must be READY, COLLECTED or CANCELLED.", {"field": "status"})
        if status == "COLLECTED" and pickup.pickup_code and pickup.is_allowed(status):
            self._check_code(pickup, code)
        pickup.change_status(status)
        self.db.commit()
        return pickup
