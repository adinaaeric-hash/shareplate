from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import PickupStatusIn
from app.serializers import pickup_to_dict
from app.services.pickup_service import PickupService

router = APIRouter(prefix="/api/pickups", tags=["Pickups"])


@router.get("")
def list_pickups(user=Depends(require_role("DONOR", "NGO")), db: Session = Depends(get_db)):
    return [pickup_to_dict(p) for p in PickupService(db).list_for(user)]


@router.patch("/{pickup_id}/status")
def update_status(pickup_id: int, body: PickupStatusIn, donor=Depends(require_role("DONOR")),
                  db: Session = Depends(get_db)):
    return pickup_to_dict(PickupService(db).update_status(donor, pickup_id, body.status))
