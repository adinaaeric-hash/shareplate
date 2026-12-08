from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base
from app.exceptions import InvalidStatusTransitionError
from app.models.common import utc_now


class Allocation(Base):
    __tablename__ = "Allocations"

    ACTIVE = "ACTIVE"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"

    allocation_id = Column(Integer, primary_key=True, autoincrement=True)
    request_id = Column(Integer, ForeignKey("DonationRequests.request_id"), nullable=False, unique=True)
    allocated_quantity = Column(Integer, nullable=False)
    status = Column(String(20), nullable=False, default=ACTIVE)
    allocated_at = Column(DateTime, nullable=False, default=utc_now)

    request = relationship("DonationRequest", back_populates="allocation")
    pickup = relationship("PickupRecord", back_populates="allocation", uselist=False)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.status is None:
            self.status = self.ACTIVE

    def cancel(self):
        """Cancel the allocation and give the food back (FR-42)."""
        if self.status != self.ACTIVE:
            raise InvalidStatusTransitionError(
                f"Cannot cancel an allocation that is {self.status}."
            )
        self.status = self.CANCELLED
        listing = self.request.listing
        if not listing.is_expired():
            listing.release(self.allocated_quantity)

    def complete(self):
        if self.status != self.ACTIVE:
            raise InvalidStatusTransitionError(
                f"Cannot complete an allocation that is {self.status}."
            )
        self.status = self.COMPLETED
