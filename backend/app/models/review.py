from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import utc_now


class Review(Base):
    """A star rating (and an optional problem report) that one side leaves for the other after a pickup."""
    __tablename__ = "Reviews"
    __table_args__ = (UniqueConstraint("pickup_id", "reviewer_id", name="uq_review_pickup_reviewer"),)

    OPEN = "OPEN"
    REVIEWED = "REVIEWED"

    review_id = Column(Integer, primary_key=True, autoincrement=True)
    pickup_id = Column(Integer, ForeignKey("PickupRecords.pickup_id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False)
    reviewee_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False)
    rating = Column(Integer, nullable=False)              # 1 to 5 stars
    comment = Column(String(300))
    report_reason = Column(String(250))                   # filled only when the reviewer reports a problem
    report_status = Column(String(20))                    # None = no report, OPEN, REVIEWED
    created_at = Column(DateTime, nullable=False, default=utc_now)

    pickup = relationship("PickupRecord", backref="reviews")
    reviewer = relationship("User", foreign_keys=[reviewer_id])
    reviewee = relationship("User", foreign_keys=[reviewee_id], backref="reviews_received")
