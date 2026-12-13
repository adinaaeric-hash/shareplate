import base64
import binascii
from datetime import timedelta

from sqlalchemy import select

from app.exceptions import (AuthorizationError, DuplicateError, ExpiredListingError, InvalidStatusTransitionError,
                            NotFoundError, ValidationError)
from app.models import FoodListing, ListingReport, RejectionNotification, SystemNotification
from app.models.common import utc_now
from app.models.matching_strategy import WeightedScoreStrategy
from app.repositories.listing_repository import ListingRepository
from app.repositories.report_repository import ReportRepository
from app.services.notification_service import NotificationService
from app.services.profile_service import MAX_PHOTO_BYTES, detect_image_type
from app.validators import (SORT_OPTIONS, bounded_int, check_coordinates, check_listing_times, fail,
                            require_text, to_naive_utc, validate_address, validate_allergens, validate_category, validate_ingredients,
                            validate_choice, validate_flag, validate_packaging, validate_reason)

FIELDS = ["food_name", "category", "quantity", "prepared_at", "expires_at",
          "pickup_address", "latitude", "longitude"]
SAFETY_FLAGS = ("halal", "vegetarian", "needs_refrigeration")
SAFETY_FIELDS = SAFETY_FLAGS + ("allergens", "packaging", "ingredients")


class ListingService:
    def __init__(self, db):
        self.db = db
        self.repo = ListingRepository(db)
        self.notifications = NotificationService(db)

    # ---- helpers ----
    def _clean(self, data):
        """Pick out the listing fields that were sent and check each one."""
        clean = {k: data[k] for k in FIELDS if data.get(k) is not None}
        for key in ("prepared_at", "expires_at"):
            if key in clean:
                clean[key] = to_naive_utc(clean[key])
        if "food_name" in clean:
            food = require_text(clean["food_name"], "food_name", 120, 2)
            if sum(ch.isalpha() for ch in food) < 2:
                fail("Food name must contain at least 2 letters.", "food_name")
            clean["food_name"] = food
        if "category" in clean:
            clean["category"] = validate_category(clean["category"])
        if "quantity" in clean:
            clean["quantity"] = bounded_int(clean["quantity"], "quantity", 1, 1000, allow_none=False)
        if "pickup_address" in clean:
            clean["pickup_address"] = validate_address(clean["pickup_address"], "pickup_address", required=True)
        check_coordinates(clean.get("latitude"), clean.get("longitude"), require_pair=False)
        # food safety details (all optional)
        for key in SAFETY_FLAGS:
            if data.get(key) is not None:
                clean[key] = validate_flag(data[key], key)
        if data.get("allergens") is not None:
            clean["allergens"] = validate_allergens(data["allergens"])
        if data.get("packaging") is not None:
            clean["packaging"] = validate_packaging(data["packaging"])
        if data.get("ingredients") is not None:
            clean["ingredients"] = validate_ingredients(data["ingredients"])
        return clean

    @staticmethod
    def _decode_photo(data_url):
        """Turn the browser's data: URL into checked image bytes."""
        header, _, payload = (data_url or "").partition(",")
        if not header.startswith("data:image/") or ";base64" not in header or not payload:
            raise ValidationError("Please choose an image file.", {"field": "image"})
        if len(payload) > MAX_PHOTO_BYTES * 4 // 3 + 16:         # too big even before it is decoded
            raise ValidationError("The picture is too large (maximum 1.5 MB).", {"field": "image"})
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
        clean = self._clean(data)
        if not clean.get("pickup_address"):
            fail("Pickup address is required.", "pickup_address")
        check_coordinates(clean.get("latitude"), clean.get("longitude"))
        if clean.get("prepared_at") and clean.get("expires_at"):
            check_listing_times(clean["prepared_at"], clean["expires_at"], utc_now(), creating=True)
        listing = donor.create_listing(clean)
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
        check_coordinates(merged["latitude"], merged["longitude"])
        check_listing_times(merged["prepared_at"], merged["expires_at"], utc_now(), creating=False)
        for key, value in changes.items():
            setattr(listing, key, value)
        if "quantity" in changes:
            listing._available_quantity = changes["quantity"]
        self._apply_photo(listing, data)
        self.db.commit()
        return listing

    def repost(self, donor, listing_id):
        """One-click 'repeat': a fresh copy of one of the donor's listings, prepared now with the same shelf life."""
        source = self._own(donor, listing_id)
        if source.status == FoodListing.REMOVED:
            raise InvalidStatusTransitionError("A removed listing cannot be repeated.")
        now = utc_now()
        shelf = min(max(source.expires_at - source.prepared_at, timedelta(hours=1)), timedelta(hours=72))
        data = {"food_name": source.food_name, "category": source.category, "quantity": source.quantity,
                "prepared_at": now, "expires_at": now + shelf,
                "pickup_address": validate_address(source.pickup_address, "pickup_address", required=True),
                "latitude": source.latitude, "longitude": source.longitude}
        for key in SAFETY_FIELDS:
            data[key] = getattr(source, key)
        check_listing_times(data["prepared_at"], data["expires_at"], now, creating=True)
        listing = donor.create_listing(data)
        self.repo.add(listing)
        self.db.flush()
        if source.image_data:                    # the uploaded photo is copied, a preset picture is just linked
            listing.image_data = source.image_data
            listing.image_url = f"/api/listings/{listing.listing_id}/photo?v={int(now.timestamp())}"
        elif source.image_url:
            listing.image_url = source.image_url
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
    def browse(self, ngo, category=None, sort_by="expiry", halal=False, vegetarian=False,
               no_refrigeration=False, avoid_allergens=None):
        sort_by = validate_choice(sort_by, "sort_by", SORT_OPTIONS) or "expiry"
        category = validate_category(category, required=False)
        avoid = [a.strip().lower() for a in (validate_allergens(avoid_allergens, "avoid_allergens") or "").split(",") if a.strip()]
        self.expire_overdue()
        helper = WeightedScoreStrategy()
        rows = []
        for listing in self.repo.list_available(utc_now()):
            if category and listing.category.lower() != category.lower():
                continue
            if halal and not listing.halal:
                continue
            if vegetarian and not listing.vegetarian:
                continue
            if no_refrigeration and listing.needs_refrigeration:
                continue
            if avoid and any(a in [x.strip().lower() for x in (listing.allergens or "").split(",")] for a in avoid):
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
        reason = validate_reason(reason)
        listing = self._get(listing_id)
        if ngo.organization is None:
            raise ValidationError("Set up your organization profile before reporting a listing.")
        org_id = ngo.organization.org_id
        already = self.db.scalars(select(ListingReport).where(
            ListingReport.listing_id == listing.listing_id, ListingReport.reported_by == org_id,
            ListingReport.status == ListingReport.OPEN)).first()
        if already is not None:
            raise DuplicateError("You have already reported this listing. An administrator will review it.")
        report = ListingReport(listing_id=listing.listing_id, reported_by=org_id, reason=reason)
        ReportRepository(self.db).add(report)
        self.db.commit()
        return report
