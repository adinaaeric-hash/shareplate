from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import ReviewIn
from app.serializers import rating_of, review_to_dict
from app.services.review_service import ReviewService

router = APIRouter(prefix="/api", tags=["Reviews"])


@router.post("/pickups/{pickup_id}/review")
def rate_pickup(pickup_id: int, body: ReviewIn, user=Depends(require_role("DONOR", "NGO")),
                db: Session = Depends(get_db)):
    review = ReviewService(db).create(user, pickup_id, body.rating, body.comment, body.report_reason)
    return review_to_dict(review, include_report=True)


@router.get("/reviews/received")
def received_reviews(user=Depends(require_role("DONOR", "NGO")), db: Session = Depends(get_db)):
    return {"summary": rating_of(user),
            "reviews": [review_to_dict(r) for r in ReviewService(db).received(user)]}
