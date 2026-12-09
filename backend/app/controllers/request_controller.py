from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import RequestIn, ReasonIn
from app.serializers import request_to_dict
from app.services.request_service import RequestService

router = APIRouter(prefix="/api/requests", tags=["Requests"])


@router.post("", status_code=201)
def create_request(body: RequestIn, ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return request_to_dict(RequestService(db).create(ngo, body.listing_id, body.quantity))


@router.get("")
def list_requests(user=Depends(require_role("DONOR", "NGO")), db: Session = Depends(get_db)):
    return [request_to_dict(r) for r in RequestService(db).list_for(user)]


@router.patch("/{request_id}/approve")
def approve_request(request_id: int, donor=Depends(require_role("DONOR")), db: Session = Depends(get_db)):
    return request_to_dict(RequestService(db).approve(donor, request_id))


@router.patch("/{request_id}/reject")
def reject_request(request_id: int, body: ReasonIn, donor=Depends(require_role("DONOR")),
                   db: Session = Depends(get_db)):
    return request_to_dict(RequestService(db).reject(donor, request_id, body.reason))


@router.patch("/{request_id}/cancel")
def cancel_request(request_id: int, ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return request_to_dict(RequestService(db).cancel(ngo, request_id))
