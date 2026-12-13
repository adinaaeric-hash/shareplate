from typing import Optional

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import ListingIn, ReasonIn
from app.serializers import listing_to_dict
from app.services.listing_service import ListingService

router = APIRouter(prefix="/api/listings", tags=["Listings"])


@router.post("", status_code=201)
def create_listing(body: ListingIn, donor=Depends(require_role("DONOR")), db: Session = Depends(get_db)):
    return listing_to_dict(ListingService(db).create(donor, body.model_dump()))


@router.get("")
def list_listings(category: Optional[str] = None, sort_by: str = "expiry", halal: bool = False,
                  vegetarian: bool = False, no_refrigeration: bool = False, avoid_allergens: Optional[str] = None,
                  user=Depends(require_role("DONOR", "NGO")), db: Session = Depends(get_db)):
    service = ListingService(db)
    if user.role == "DONOR":
        return [listing_to_dict(l) for l in service.list_mine(user)]
    items = []
    for listing, distance in service.browse(user, category, sort_by, halal, vegetarian, no_refrigeration,
                                            avoid_allergens):
        item = listing_to_dict(listing)
        item["distance_km"] = None if distance is None else round(distance, 1)
        items.append(item)
    return items


@router.post("/{listing_id}/repeat", status_code=201)
def repeat_listing(listing_id: int, donor=Depends(require_role("DONOR")), db: Session = Depends(get_db)):
    """Post the same food again, prepared now, with one click."""
    return listing_to_dict(ListingService(db).repost(donor, listing_id))


@router.get("/{listing_id}/photo")
def show_photo(listing_id: int, db: Session = Depends(get_db)):
    """The food photo. Public, so an <img> tag can load it without a login."""
    raw, media_type = ListingService(db).get_photo(listing_id)
    return Response(content=raw, media_type=media_type, headers={"Cache-Control": "public, max-age=31536000, immutable"})


@router.get("/{listing_id}")
def get_listing(listing_id: int, user=Depends(require_role("DONOR", "NGO")), db: Session = Depends(get_db)):
    return listing_to_dict(ListingService(db).get_for_user(user, listing_id))


@router.put("/{listing_id}")
def update_listing(listing_id: int, body: ListingIn, donor=Depends(require_role("DONOR")),
                   db: Session = Depends(get_db)):
    return listing_to_dict(ListingService(db).update(donor, listing_id, body.model_dump()))


@router.delete("/{listing_id}")
def remove_listing(listing_id: int, donor=Depends(require_role("DONOR")), db: Session = Depends(get_db)):
    return listing_to_dict(ListingService(db).remove(donor, listing_id))


@router.post("/{listing_id}/report", status_code=201)
def report_listing(listing_id: int, body: ReasonIn, ngo=Depends(require_role("NGO")),
                   db: Session = Depends(get_db)):
    report = ListingService(db).report(ngo, listing_id, body.reason)
    return {"report_id": report.report_id, "message": "Thank you. An administrator will review this listing."}
