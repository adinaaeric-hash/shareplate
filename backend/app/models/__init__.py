# Import every model so SQLAlchemy can resolve the relationships between them.
from app.models.food_listing import FoodListing
from app.models.pickup_record import PickupRecord
from app.models.allocation import Allocation
from app.models.review import Review
from app.models.password_reset import PasswordResetRequest
from app.models.audit_log import AuditLog
from app.models.donation_request import DonationRequest
from app.models.organization import Organization
from app.models.listing_report import ListingReport
from app.models.notification import (
    Notification,
    RequestNotification,
    ApprovalNotification,
    RejectionNotification,
    ExpiryNotification,
    SystemNotification,
)
from app.models.user import User, Donor, NGO, Admin
from app.models.matching_strategy import MatchingStrategy, WeightedScoreStrategy, UrgencyFirstStrategy
