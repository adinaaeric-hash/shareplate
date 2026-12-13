from sqlalchemy import Boolean, Column, Integer, String, DateTime, Numeric, ForeignKey, LargeBinary
from sqlalchemy.orm import deferred, relationship

from app.database import Base
from app.exceptions import (
    ValidationError,
    ExpiredListingError,
    InsufficientQuantityError,
)
from app.models.common import utc_now


class FoodListing(Base):
    __tablename__ = "FoodListings"

    AVAILABLE = "AVAILABLE"
    FULLY_ALLOCATED = "FULLY_ALLOCATED"
    EXPIRED = "EXPIRED"
    REMOVED = "REMOVED"

    listing_id = Column(Integer, primary_key=True, autoincrement=True)
    donor_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False)
    food_name = Column(String(120), nullable=False)
    category = Column(String(50), nullable=False)
    quantity = Column(Integer, nullable=False)
    # Encapsulation: the real column is private and can only be changed
    # through reserve() and release(), which enforce the quantity rules.
    _available_quantity = Column("available_quantity", Integer, nullable=False)
    prepared_at = Column(DateTime, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    pickup_address = Column(String(250))
    latitude = Column(Numeric(9, 6))
    longitude = Column(Numeric(9, 6))
    status = Column(String(20), nullable=False, default=AVAILABLE)
    created_at = Column(DateTime, nullable=False, default=utc_now)
    image_url = Column(String(300))                    # address of the uploaded food photo, if any
    image_data = deferred(Column(LargeBinary))         # the photo itself (only loaded when it is shown)
    # food safety details NGOs can filter on
    halal = Column(Boolean, default=False)
    vegetarian = Column(Boolean, default=False)
    needs_refrigeration = Column(Boolean, default=False)
    allergens = Column(String(100))                    # e.g. "Nuts, Dairy"; empty = none declared
    ingredients = Column(String(300))                  # free text list of what is in the food
    packaging = Column(String(30))                     # Sealed packs, Covered trays, ...

    donor = relationship("Donor", back_populates="listings")
    requests = relationship("DonationRequest", back_populates="listing")
    reports = relationship("ListingReport", back_populates="listing")

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self._available_quantity is None and self.quantity is not None:
            self._available_quantity = self.quantity
        if self.status is None:
            self.status = self.AVAILABLE

    # ---- read-only view of the private quantity ----
    @property
    def available_quantity(self):
        return self._available_quantity

    # ---- validation (FR-11) ----
    @staticmethod
    def validate_new(data):
        required = ["food_name", "category", "quantity", "prepared_at", "expires_at"]
        for field in required:
            if data.get(field) in (None, ""):
                raise ValidationError(f"{field} is required.", {"field": field})
        qty = data["quantity"]
        if not isinstance(qty, int) or isinstance(qty, bool) or not 1 <= qty <= 1000:
            raise ValidationError(
                "Quantity must be a whole number between 1 and 1000.", {"field": "quantity"}
            )
        if data["expires_at"] <= data["prepared_at"]:
            raise ValidationError(
                "Expiry time must be later than preparation time.", {"field": "expires_at"}
            )
        if data["expires_at"] <= utc_now():
            raise ValidationError("Expiry time is already in the past.", {"field": "expires_at"})

    # ---- behaviour ----
    def is_expired(self, now=None):
        now = now or utc_now()
        return self.expires_at <= now

    def is_available(self, now=None):
        return (
            self.status == self.AVAILABLE
            and not self.is_expired(now)
            and self._available_quantity > 0
        )

    def reserve(self, qty):
        """Take qty boxes out of the available quantity (used on approval)."""
        if not isinstance(qty, int) or qty < 1:
            raise ValidationError("Quantity must be at least 1.", {"field": "quantity"})
        if self.status == self.REMOVED or self.is_expired():
            raise ExpiredListingError("This listing is no longer available.")
        if qty > self._available_quantity:
            raise InsufficientQuantityError(
                f"Only {self._available_quantity} boxes are still available.",
                {"available": self._available_quantity, "requested": qty},
            )
        self._available_quantity -= qty
        if self._available_quantity == 0:
            self.status = self.FULLY_ALLOCATED

    def release(self, qty):
        """Give qty boxes back (used when an allocation is cancelled)."""
        if not isinstance(qty, int) or qty < 1:
            raise ValidationError("Quantity must be at least 1.", {"field": "quantity"})
        self._available_quantity = min(self.quantity, self._available_quantity + qty)
        if self.status == self.FULLY_ALLOCATED and self._available_quantity > 0:
            self.status = self.AVAILABLE