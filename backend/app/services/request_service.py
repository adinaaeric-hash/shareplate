from app.exceptions import (AuthorizationError, DuplicateError, ExpiredListingError,
                            InsufficientQuantityError, NotFoundError, ValidationError)
from app.models import (ApprovalNotification, DonationRequest, RejectionNotification,
                        RequestNotification)
from app.repositories.listing_repository import ListingRepository
from app.repositories.request_repository import RequestRepository
from app.services.notification_service import NotificationService
from app.validators import bounded_int, validate_reason


class RequestService:
    def __init__(self, db):
        self.db = db
        self.requests = RequestRepository(db)
        self.listings = ListingRepository(db)
        self.notifications = NotificationService(db)

    def _get(self, request_id):
        request = self.requests.get(request_id)
        if request is None:
            raise NotFoundError("Request not found.")
        return request

    def _check_donor(self, donor, request):
        if request.listing.donor_id != donor.user_id:
            raise AuthorizationError("You can only manage requests for your own listings.")

    # ---- NGO ----
    def create(self, ngo, listing_id, quantity):
        if not ngo.can_request():
            raise AuthorizationError("Your organization must be verified by an administrator before requesting food.")
        org = ngo.organization
        if org.storage_capacity is None:
            raise ValidationError("Set your storage capacity in your profile before requesting food.",
                                  {"field": "storage_capacity"})
        listing_id = bounded_int(listing_id, "listing_id", 1, allow_none=False)
        quantity = bounded_int(quantity, "quantity", 1, 1000, allow_none=False)
        listing = self.listings.get(listing_id)
        if listing is None:
            raise NotFoundError("Listing not found.")
        if not listing.is_available():
            raise ExpiredListingError("This listing is no longer available.")
        if quantity > listing.available_quantity:
            raise InsufficientQuantityError(
                f"Only {listing.available_quantity} boxes are still available.",
                {"available": listing.available_quantity, "requested": quantity})
        if quantity > ngo.free_capacity():
            raise InsufficientQuantityError(
                f"Your free storage capacity is {ngo.free_capacity()} boxes.",
                {"free_capacity": ngo.free_capacity(), "requested": quantity})
        if self.requests.has_pending(listing.listing_id, org.org_id):
            raise DuplicateError("You already have a pending request for this listing.")
        request = self.requests.add(DonationRequest(
            listing_id=listing.listing_id, org_id=org.org_id, requested_quantity=quantity))
        self.notifications.notify(RequestNotification(
            listing.donor_id, ngo_name=org.org_name, quantity=quantity, food_name=listing.food_name))
        self.db.commit()
        return request

    def cancel(self, ngo, request_id):
        request = self._get(request_id)
        if ngo.organization is None or request.org_id != ngo.organization.org_id:
            raise AuthorizationError("You can only cancel your own requests.")
        request.cancel()
        self.db.commit()
        return request

    # ---- both roles ----
    def list_for(self, user):
        if user.role == "DONOR":
            return self.requests.list_for_donor(user.user_id)
        if user.organization is None:
            return []
        return self.requests.list_for_org(user.organization.org_id)

    # ---- donor ----
    def approve(self, donor, request_id):
        request = self._get(request_id)
        self._check_donor(donor, request)
        listing = self.listings.get_for_update(request.listing_id)   # lock the row
        waiting = [r for r in listing.requests if r.is_pending() and r is not request]
        donor.approve_request(request)          # reserve + allocation + pickup, all or nothing
        self.notifications.notify(ApprovalNotification(
            request.organization.user_id, quantity=request.requested_quantity, food_name=listing.food_name))
        for other in waiting:                   # FR-36: tell NGOs whose requests were auto-rejected
            if other.status == "REJECTED":
                self.notifications.notify(RejectionNotification(
                    other.organization.user_id, food_name=listing.food_name, reason=other.reason))
        self.db.commit()
        return request

    def reject(self, donor, request_id, reason=None):
        request = self._get(request_id)
        self._check_donor(donor, request)
        reason = validate_reason(reason, required=False, min_length=3)
        request.reject(reason)
        self.notifications.notify(RejectionNotification(
            request.organization.user_id, food_name=request.listing.food_name, reason=reason))
        self.db.commit()
        return request
