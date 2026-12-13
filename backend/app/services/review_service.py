from sqlalchemy import select

from app.exceptions import (AuthorizationError, DuplicateError, InvalidStatusTransitionError,
                            NotFoundError)
from app.models import PickupRecord, Review, SystemNotification
from app.serializers import display_name
from app.services.audit_service import AuditService
from app.services.notification_service import NotificationService
from app.validators import bounded_int, optional_text, validate_reason


class ReviewService:
    """Donor and NGO rate each other, and can report a problem, once the food has been collected."""

    def __init__(self, db):
        self.db = db
        self.notifications = NotificationService(db)

    def create(self, user, pickup_id, rating, comment, report_reason):
        # check the input first, then the rules about this pickup
        rating = bounded_int(rating, "rating", 1, 5, allow_none=False)
        comment = optional_text(comment, "comment", 300, 3, multiline=True)
        report_reason = validate_reason(report_reason, "report_reason", required=False)
        pickup_id = bounded_int(pickup_id, "pickup_id", 1, allow_none=False)

        pickup = self.db.get(PickupRecord, pickup_id)
        if pickup is None:
            raise NotFoundError("Pickup not found.")
        request = pickup.allocation.request
        donor = request.listing.donor
        ngo = request.organization.user
        if user.user_id == donor.user_id:
            reviewee = ngo
        elif user.user_id == ngo.user_id:
            reviewee = donor
        else:
            raise AuthorizationError("You can only rate pickups that you took part in.")
        if pickup.status != PickupRecord.COLLECTED:
            raise InvalidStatusTransitionError(
                "You can rate the other side once the food has been collected.",
                {"status": pickup.status})
        already = self.db.scalars(select(Review).where(
            Review.pickup_id == pickup.pickup_id, Review.reviewer_id == user.user_id)).first()
        if already is not None:
            raise DuplicateError("You have already rated this pickup.")

        review = Review(pickup_id=pickup.pickup_id, reviewer_id=user.user_id, reviewee_id=reviewee.user_id,
                        rating=rating, comment=comment, report_reason=report_reason,
                        report_status=Review.OPEN if report_reason else None)
        self.db.add(review)
        self.db.flush()
        self.notifications.notify(SystemNotification(
            reviewee.user_id,
            message=f"{display_name(user)} rated '{request.listing.food_name}' {rating} out of 5 stars."))
        self.db.commit()
        return review

    def received(self, user):
        return list(self.db.scalars(select(Review).where(Review.reviewee_id == user.user_id)
                                    .order_by(Review.created_at.desc())))

    # ---- administrator ----
    def reported(self, status=None):
        stmt = select(Review).where(Review.report_status.is_not(None)).order_by(Review.created_at.desc())
        if status:
            stmt = stmt.where(Review.report_status == status)
        return list(self.db.scalars(stmt))

    def mark_report_reviewed(self, admin, review_id):
        review = self.db.get(Review, review_id)
        if review is None or review.report_status is None:
            raise NotFoundError("Report not found.")
        review.report_status = Review.REVIEWED
        AuditService(self.db).log(admin, "REPORT_REVIEWED", review.pickup.allocation.request.listing.food_name,
                                  review.report_reason)
        self.db.commit()
        return review
