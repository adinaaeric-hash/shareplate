import secrets

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base
from app.exceptions import InvalidStatusTransitionError
from app.models.common import utc_now


def new_pickup_code():
    """A random 4-digit code the NGO shows to the donor when the food is handed over."""
    return f"{secrets.randbelow(10000):04d}"


class PickupRecord(Base):
    __tablename__ = "PickupRecords"

    SCHEDULED = "SCHEDULED"
    READY = "READY"
    COLLECTED = "COLLECTED"
    CANCELLED = "CANCELLED"

    # Allowed status changes (FR-40). Anything else is refused.
    ALLOWED = {
        SCHEDULED: {READY, CANCELLED},
        READY: {COLLECTED, CANCELLED},
        COLLECTED: set(),
        CANCELLED: set(),
    }

    pickup_id = Column(Integer, primary_key=True, autoincrement=True)
    allocation_id = Column(Integer, ForeignKey("Allocations.allocation_id"), nullable=False, unique=True)
    status = Column(String(20), nullable=False, default=SCHEDULED)
    scheduled_at = Column(DateTime, default=utc_now)
    collected_at = Column(DateTime)
    pickup_code = Column(String(6))              # 4 digits; the donor must enter it to mark the pickup collected
    code_attempts = Column(Integer, default=0)   # wrong codes entered so far

    allocation = relationship("Allocation", back_populates="pickup")

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.status is None:
            self.status = self.SCHEDULED
        if self.scheduled_at is None:
            self.scheduled_at = utc_now()
        if self.pickup_code is None:
            self.pickup_code = new_pickup_code()
        if self.code_attempts is None:
            self.code_attempts = 0

    def issue_code(self):
        """Give the pickup a fresh code and forget the wrong tries."""
        self.pickup_code = new_pickup_code()
        self.code_attempts = 0

    def is_allowed(self, new_status):
        return new_status in self.ALLOWED.get(self.status, set())

    def change_status(self, new_status):
        if not self.is_allowed(new_status):
            raise InvalidStatusTransitionError(
                f"Cannot change pickup status from {self.status} to {new_status}.",
                {"from": self.status, "to": new_status},
            )
        self.status = new_status
        if new_status == self.COLLECTED:
            self.collected_at = utc_now()
            self.allocation.complete()
        elif new_status == self.CANCELLED:
            self.allocation.cancel()
