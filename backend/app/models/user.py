import bcrypt
from sqlalchemy import Column, Integer, String, Boolean, DateTime, LargeBinary, select, func
from sqlalchemy.orm import deferred, relationship, object_session

from app.database import Base
from app.exceptions import AuthorizationError, ValidationError
from app.models.common import utc_now
from app.models.food_listing import FoodListing


class User(Base):
    """Abstract base class for Donor, NGO and Admin.

    One table (Users) holds all three roles. The `role` column tells SQLAlchemy
    which subclass to build when a row is loaded (inheritance).
    """

    __tablename__ = "Users"

    user_id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), nullable=False)
    email = Column(String(150), nullable=False, unique=True)
    # Encapsulation: the hash is private; only set_password / verify_password touch it.
    _password_hash = Column("password_hash", String(255), nullable=False)
    role = Column(String(20), nullable=False)
    donor_type = Column(String(30))
    phone = Column(String(20))
    # Profile details shown on the profile page (all optional)
    address = Column(String(250))
    bio = Column(String(500))
    opening_hours = Column(String(100))
    website = Column(String(150))
    image_url = Column(String(300))          # cover photo: a preset/online address or an uploaded image's address
    avatar_url = Column(String(300))         # profile picture: set when the user uploads one
    # Uploaded pictures (resized by the browser first). deferred = only loaded when really needed.
    avatar_image = deferred(Column(LargeBinary))
    cover_image = deferred(Column(LargeBinary))
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    notifications = relationship("Notification", back_populates="user")

    __mapper_args__ = {"polymorphic_on": role}

    def __init__(self, **kwargs):
        password = kwargs.pop("password", None)
        super().__init__(**kwargs)
        if self.is_active is None:
            self.is_active = True
        if password is not None:
            self.set_password(password)

    # ---- password handling (FR-2, FR-3) ----
    def set_password(self, plain):
        if not plain or len(plain) < 8:
            raise ValidationError("Password must be at least 8 characters.", {"field": "password"})
        if len(plain.encode("utf-8")) > 72:             # bcrypt cannot hash more than 72 bytes
            raise ValidationError("Password is too long (maximum 72 characters).", {"field": "password"})
        self._password_hash = bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

    def verify_password(self, plain):
        if not plain or not self._password_hash or len(plain.encode("utf-8")) > 72:
            return False
        return bcrypt.checkpw(plain.encode("utf-8"), self._password_hash.encode("utf-8"))

    # ---- polymorphic methods: each role overrides both ----
    def get_dashboard_data(self):
        raise NotImplementedError("Each role builds its own dashboard data.")

    def get_permissions(self):
        raise NotImplementedError("Each role defines its own permissions.")


class Donor(User):
    __mapper_args__ = {"polymorphic_identity": "DONOR"}

    listings = relationship("FoodListing", back_populates="donor")

    def create_listing(self, data):
        """Validate the data and build a new listing owned by this donor."""
        FoodListing.validate_new(data)
        return FoodListing(donor_id=self.user_id, **data)

    def approve_request(self, request):
        """Approve a request for one of this donor's own listings."""
        if request.listing.donor_id != self.user_id:
            raise AuthorizationError("You can only approve requests for your own listings.")
        return request.approve()

    def get_dashboard_data(self):
        by_status = {}
        pending = 0
        completed = 0
        for listing in self.listings:
            by_status[listing.status] = by_status.get(listing.status, 0) + 1
            for request in listing.requests:
                if request.is_pending():
                    pending += 1
                if request.allocation is not None and request.allocation.status == "COMPLETED":
                    completed += 1
        return {
            "role": "DONOR",
            "total_listings": len(self.listings),
            "listings_by_status": by_status,
            "pending_requests": pending,
            "completed_donations": completed,
        }

    def get_permissions(self):
        return {"listing:create", "listing:edit", "listing:remove", "request:review",
                "pickup:update", "dashboard:view", "notification:view"}


class NGO(User):
    __mapper_args__ = {"polymorphic_identity": "NGO"}

    organization = relationship("Organization", back_populates="user", uselist=False)

    # The organisation details live in the Organizations table; these
    # properties let the rest of the code read them straight from the NGO.
    @property
    def org_name(self):
        return self.organization.org_name if self.organization else None

    @property
    def storage_capacity(self):
        return self.organization.storage_capacity if self.organization else None

    @property
    def required_quantity(self):
        return self.organization.required_quantity if self.organization else None

    @property
    def verification_status(self):
        return self.organization.verification_status if self.organization else None

    def free_capacity(self):
        """Storage capacity minus the food already allocated and not yet collected."""
        org = self.organization
        if org is None or org.storage_capacity is None:
            return 0
        reserved = 0
        for request in org.requests:
            allocation = request.allocation
            if allocation is not None and allocation.status == "ACTIVE":
                reserved += allocation.allocated_quantity
        return max(org.storage_capacity - reserved, 0)

    def can_request(self):
        return self.is_active and self.verification_status == "VERIFIED"

    def get_dashboard_data(self):
        by_status = {}
        received = 0
        requests = self.organization.requests if self.organization else []
        for request in requests:
            by_status[request.status] = by_status.get(request.status, 0) + 1
            if request.allocation is not None and request.allocation.status == "COMPLETED":
                received += request.allocation.allocated_quantity
        return {
            "role": "NGO",
            "verification_status": self.verification_status,
            "requests_by_status": by_status,
            "total_boxes_received": received,
            "free_capacity": self.free_capacity(),
        }

    def get_permissions(self):
        return {"profile:edit", "listing:browse", "match:view", "request:create",
                "request:cancel", "donation:track", "listing:report",
                "dashboard:view", "notification:view"}


class Admin(User):
    __mapper_args__ = {"polymorphic_identity": "ADMIN"}

    def verify_ngo(self, ngo, decision):
        """decision is 'VERIFIED' or 'REJECTED'."""
        if decision not in ("VERIFIED", "REJECTED"):
            raise ValidationError("Decision must be VERIFIED or REJECTED.", {"field": "decision"})
        if ngo.organization is None:
            raise ValidationError("This NGO has no organization profile yet.")
        ngo.organization.verification_status = decision

    def remove_listing(self, listing, reason):
        if not reason:
            raise ValidationError("A reason is required to remove a listing.", {"field": "reason"})
        listing.status = FoodListing.REMOVED

    def get_dashboard_data(self):
        from app.models.organization import Organization
        session = object_session(self)
        if session is None:
            raise RuntimeError("The admin must be loaded in a session to build the dashboard.")

        def count(model, *conditions):
            return session.scalar(select(func.count()).select_from(model).where(*conditions))

        return {
            "role": "ADMIN",
            "total_users": count(User),
            "donors": count(User, User.role == "DONOR"),
            "ngos": count(User, User.role == "NGO"),
            "total_listings": count(FoodListing),
            "pending_ngo_verifications": count(Organization, Organization.verification_status == "UNVERIFIED"),
        }

    def get_permissions(self):
        return {"user:view", "ngo:verify", "listing:remove_any", "report:review",
                "user:deactivate", "stats:view", "dashboard:view", "notification:view"}
