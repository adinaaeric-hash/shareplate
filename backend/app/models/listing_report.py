from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import utc_now


class ListingReport(Base):
    __tablename__ = "ListingReports"

    OPEN = "OPEN"
    REVIEWED = "REVIEWED"

    report_id = Column(Integer, primary_key=True, autoincrement=True)
    listing_id = Column(Integer, ForeignKey("FoodListings.listing_id"), nullable=False)
    reported_by = Column(Integer, ForeignKey("Organizations.org_id"), nullable=False)
    reason = Column(String(250), nullable=False)
    status = Column(String(20), nullable=False, default=OPEN)
    created_at = Column(DateTime, nullable=False, default=utc_now)

    listing = relationship("FoodListing", back_populates="reports")
    reporter = relationship("Organization", back_populates="reports")

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.status is None:
            self.status = self.OPEN
