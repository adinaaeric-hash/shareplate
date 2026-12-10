from app.exceptions import AuthorizationError, NotFoundError, ValidationError
from app.repositories.pickup_repository import PickupRepository

VALID_STATUSES = {"SCHEDULED", "READY", "COLLECTED", "CANCELLED"}


class PickupService:
    def __init__(self, db):
        self.db = db
        self.repo = PickupRepository(db)

    def list_for(self, user):
        if user.role == "DONOR":
            return self.repo.list_for_donor(user.user_id)
        if user.organization is None:
            return []
        return self.repo.list_for_org(user.organization.org_id)

    def update_status(self, donor, pickup_id, status):
        pickup = self.repo.get(pickup_id)
        if pickup is None:
            raise NotFoundError("Pickup not found.")
        if pickup.allocation.request.listing.donor_id != donor.user_id:
            raise AuthorizationError("You can only update pickups for your own listings.")
        status = (status or "").upper()
        if status not in VALID_STATUSES:
            raise ValidationError("Status must be READY, COLLECTED or CANCELLED.", {"field": "status"})
        pickup.change_status(status)
        self.db.commit()
        return pickup
