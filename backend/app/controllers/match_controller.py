from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.serializers import match_to_dict
from app.services.listing_service import ListingService
from app.services.matching_service import MatchingService, STRATEGIES

router = APIRouter(prefix="/api/matches", tags=["Matching"])


@router.get("")
def get_matches(strategy: str = "weighted", ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    ListingService(db).expire_overdue()
    strategy_class = STRATEGIES.get(strategy, STRATEGIES["weighted"])
    service = MatchingService(db, strategy_class())
    return [match_to_dict(m) for m in service.recommend(ngo)]
