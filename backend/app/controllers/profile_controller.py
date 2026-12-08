from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_role
from app.schemas import ProfileIn, OrganizationIn
from app.serializers import user_to_dict, org_to_dict
from app.services.profile_service import ProfileService

router = APIRouter(prefix="/api", tags=["Profile"])


@router.get("/profile")
def get_profile(user=Depends(get_current_user)):
    return user_to_dict(user)


@router.put("/profile")
def update_profile(body: ProfileIn, user=Depends(get_current_user), db: Session = Depends(get_db)):
    return user_to_dict(ProfileService(db).update_profile(user, body.model_dump()))


@router.get("/organization")
def get_organization(ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return org_to_dict(ProfileService(db).get_organization(ngo))


@router.put("/organization")
def update_organization(body: OrganizationIn, ngo=Depends(require_role("NGO")), db: Session = Depends(get_db)):
    return org_to_dict(ProfileService(db).update_organization(ngo, body.model_dump()))
