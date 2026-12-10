import base64
import binascii

from app.exceptions import (AuthorizationError, ExpiredListingError, InvalidStatusTransitionError,
                            NotFoundError, ValidationError)
from app.models import FoodListing, ListingReport, RejectionNotification, SystemNotification
from app.models.common import utc_now
from app.models.matching_strategy import WeightedScoreStrategy
from app.repositories.listing_repository import ListingRepository
from app.repositories.report_repository import ReportRepository
from app.services.notification_service import NotificationService
from app.services.profile_service import MAX_PHOTO_BYTES, detect_image_type
from app.validators import require_text, to_naive_utc, check_coordinates

FIELDS = ["food_name", "category", "quantity", "prepared_at", "expires_at",
          "pickup_address", "latitude", "longitude"]


class ListingService:
    def __init__(self, db):
        self.db = db
        self.repo = ListingRepository(db)
        self.notifications = NotificationService(db)

    # ---- helpers ----
    def _clean(self, data):
        clean = {k: data[k] for k in FIELDS if data.get(k) is not None}
        for key in ("prepared_at", "expires_at"):
            if key in clean:
                clean[key] = to_naive_utc(clean[key])
        for key in ("food_name", "category", "pickup_address"):
            if isinstance(clean.get(key), str):
                clean[key] = clean[key].strip()
        check_coordinates(clean.get("latitude"), clean.get("longitude"))
        return clean

    @staticmethod
    def _decode_photo(data_url):
        """Turn the browser's data: URL into checked image bytes."""
        header, _, payload = (data_url or "").partition(",")
        if not header.startswith("data:image/") or ";base64" not in header or not payload:
            raise ValidationError("Please choose an image file.", {"field": "image"})
        try:
            raw = base64.b64decode(payload, validate=True)
        except (binascii.Error, ValueError):
            raise ValidationError("That image could not be read.", {"field": "image"})
        if len(raw) > MAX_PHOTO_BYTES:
            raise ValidationError("The picture is too large (maximum 1.5 MB).", {"field": "image"})
        if detect_image_type(raw) is None:
            raise ValidationError("Only JPEG, PNG or WebP pictures are allowed.", {"field": "image"})
        return raw

    def _apply_photo(self, listing, data):
        """Add, replace or remove the food photo according to the form data."""
        if data.get("remove_image") and not data.get("image"):
            listing.image_data, listing.image_url = None, None
        elif data.get("image"):
            listing.image_data = self._decode_photo(data["image"])
            listing.image_url = f"/api/listings/{listing.listing_id}/photo?v={int(utc_now().timestamp())}"

    def get_photo(self, listing_id):
        listing = self.repo.get(listing_id)
        raw = None if listing is None else listing.image_data
        if not raw:
            raise NotFoundError("No picture found.")
        return raw, detect_image_type(raw) or "application/octet-stream"

    def _get(self, listing_id):
        listing = self.repo.get(listing_id)
        if listing is None:
            raise NotFoundError("Listing not found.")
        return listing

    def _own(self, donor, listing_id):
        listing = self._get(listing_id)
        if listing.donor_id != donor.user_id:
            raise AuthorizationError("You can only change your own listings.")
        return listing

    @staticmethod
    def _has_approved(listing):
        return any(r.status == "APPROVED" for r in listing.requests)

    def expire_overdue(self):
        if self.repo.expire_overdue(utc_now()):
            self.db.commit()

    # ---- donor actions ----
    def create(self, donor, data):
        listing = donor.create_listing(self._clean(data))
        self.repo.add(listing)
        self.db.flush()                       # gives the listing its id, needed for the photo address
        self._apply_photo(listing, data)
        self.db.commit()
        return listing

    def update(self, donor, listing_id, data):
        listing = self._own(donor, listing_id)
        if listing.status in (FoodListing.EXPIRED, FoodListing.REMOVED) or listing.is_expired():
            raise ExpiredListingError("Expired or removed listings cannot be edited.")
        if self._has_approved(listing):
            raise InvalidStatusTransitionError(
                "This listing already has an approved allocation and can no longer be edited.")
        changes = self._clean(data)
        merged = {k: getattr(listing, k) for k in FIELDS}
        merged.update(changes)
        FoodListing.validate_new(merged)
        for key, value in changes.items():
            setattr(listing, key, value)
        if "quantity" in changes:
            listing._available_quantity = changes["quantity"]
        self._apply_photo(listing, data)
        self.db.commit()
        return listing

    def close_listing(self, listing, reason, donor_message=None):
        """Remove a listing, reject its pending requests and tell the people affected."""
        listing.status = FoodListing.REMOVED
        for request in listing.requests:
            if request.is_pending():
                request.reject("Listing removed")
                self.notifications.notify(RejectionNotification(
                    request.organization.user_id, food_name=listing.food_name, reason="listing removed"))
        if donor_message:
            self.notifications.notify(SystemNotification(listing.donor_id, message=donor_message))

    def remove(self, donor, listing_id):
        listing = self._own(donor, listing_id)
        if listing.status == FoodListing.REMOVED:
            raise InvalidStatusTransitionError("This listing is already removed.")
        if self._has_approved(listing):
            raise InvalidStatusTransitionError(
                "This listing already has an approved allocation and cannot be removed.")
        self.close_listing(listing, "removed by donor")
        self.db.commit()
        return listing

    def list_mine(self, donor):
        self.expire_overdue()
        return self.repo.list_by_donor(donor.user_id)

    # ---- NGO actions ----
    def browse(self, ngo, category=None, sort_by="expiry"):
        self.expire_overdue()
        helper = WeightedScoreStrategy()
        rows = []
        for listing in self.repo.list_available(utc_now()):
            if category and listing.category.lower() != category.lower():
                continue
            rows.append((listing, helper.distance_km(listing, ngo)))
        if sort_by == "distance":
            rows.sort(key=lambda r: (r[1] is None, r[1] if r[1] is not None else 0))
        return rows

    def get_for_user(self, user, listing_id):
        listing = self._get(listing_id)
        if user.role == "DONOR" and listing.donor_id != user.user_id:
            raise AuthorizationError("You can only view your own listings.")
        if user.role == "NGO" and listing.status == FoodListing.REMOVED:
            raise NotFoundError("Listing not found.")
        return listing

    def report(self, ngo, listing_id, reason):
        listing = self._get(listing_id)
        reason = require_text(reason, "reason", 250)
        report = ListingReport(listing_id=listing.listing_id,
                               reported_by=ngo.organization.org_id, reason=reason)
        ReportRepository(self.db).add(report)
        self.db.commit()
        return report