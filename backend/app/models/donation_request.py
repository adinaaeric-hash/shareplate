from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base
from app.exceptions import InvalidStatusTransitionError
from app.models.allocation import Allocation
from app.models.pickup_record import PickupRecord
from app.models.common import utc_now


class DonationRequest(Base):
    __tablename__ = "DonationRequests"

    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"

    # Pending can become Approved, Rejected or Cancelled; nothing else (Appendix B).
    ALLOWED = {
        PENDING: {APPROVED, REJECTED, CANCELLED},
        APPROVED: set(),
        REJECTED: set(),
        CANCELLED: set(),
    }

    request_id = Column(Integer, primary_key=True, autoincrement=True)
    listing_id = Column(Integer, ForeignKey("FoodListings.listing_id"), nullable=False)
    org_id = Column(Integer, ForeignKey("Organizations.org_id"), nullable=False)
    requested_quantity = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False, default=PENDING)
    reason = Column(String(250))
    created_at = Column(DateTime, nullable=False, default=utc_now)
    decided_at = Column(DateTime)

    listing = relationship("FoodListing", back_populates="requests")
    organization = relationship("Organization", back_populates="requests")
    allocation = relationship("Allocation", back_populates="request", uselist=False)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.status is None:
            self.status = self.PENDING

    def is_pending(self):
        return self.status == self.PENDING

    def _change_status(self, new_status):
        if new_status not in self.ALLOWED.get(self.status, set()):
            raise InvalidStatusTransitionError(
                f"Cannot change a {self.status} request to {new_status}.",
                {"from": self.status, "to": new_status},
            )
        self.status = new_status
        self.decided_at = utc_now()

    def approve(self):
        """Approve: reserve the quantity, then create the allocation and pickup (FR-33)."""
        if not self.is_pending():
            raise InvalidStatusTransitionError(
                f"Only a pending request can be approved (this one is {self.status})."
            )
        # reserve() raises InsufficientQuantityError if there is not enough food.
        self.listing.reserve(self.requested_quantity)
        self._change_status(self.APPROVED)
        allocation = Allocation(allocated_quantity=self.requested_quantity)
        allocation.pickup = PickupRecord()
        self.allocation = allocation
        # FR-36: when the listing is empty, reject the remaining pending requests.
        if self.listing.available_quantity == 0:
            for other in self.listing.requests:
                if other is not self and other.is_pending():
                    other.reject("Listing fully allocated")
        return allocation

    def reject(self, reason=None):
        self._change_status(self.REJECTED)
        self.reason = reason

    def cancel(self):
        self._change_status(self.CANCELLED)
