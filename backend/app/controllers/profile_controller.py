from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_role
from app.schemas import OrganizationIn, PhotoIn, ProfileIn
from app.serializers import user_to_dict, org_to_dict
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/api", tags=["Profile"])


@router.get("/profile")
def get_profile(user=Depends(get_current_user)):
    return user_to_dict(user)


@router.put("/profile")
def update_profile(body: ProfileIn, user=Depends(get_current_user), db: Session = Depends(get_db)):
    return user_to_dict(ProfileService(db).update_profile(user, body.model_dump()))


@router.put("/profile/photo/{kind}")
def upload_photo(kind: str, body: PhotoIn, user=Depends(get_current_user), db: Session = Depends(get_db)):
    return user_to_dict(ProfileService(db).set_photo(user, kind, body.data))


@router.delete("/profile/photo/{kind}")
def remove_photo(kind: str, user=Depends(get_current_user), db: Session = Depends(get_db)):
    return user_to_dict(ProfileService(db).remove_photo(user, kind))


@router.get("/users/{user_id}/{kind}")
def show_photo(user_id: int, kind: str, db: Session = Depends(get_db)):
    raw, media_type = ProfileService(db).get_photo(user_id, kind)
    return Response(content=raw, media_type=media_type, headers={"Cache-Control": "public, max-age=31536000, immutable"})


@router.get("/organization")
def get_organization(ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return org_to_dict(ProfileService(db).get_organization(ngo))


@router.put("/organization")
def update_organization(body: OrganizationIn, ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return org_to_dict(ProfileService(db).update_organization(ngo, body.model_dump()))
