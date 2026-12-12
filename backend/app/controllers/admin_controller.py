from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import VerifyIn, ReasonIn
from app.serializers import user_to_dict, org_to_dict, org_review_dict, report_to_dict, listing_to_dict, request_to_dict
from app.services.admin_service import AdminService

router = APIRouter(prefix="/api/admin", tags=["Administration"])
admin_only = require_role("ADMIN")


@router.get("/users")
def list_users(role: Optional[str] = None, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [user_to_dict(u) for u in AdminService(db).list_users(role)]


@router.get("/organizations")
def list_organizations(status: Optional[str] = None, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [org_review_dict(o) for o in AdminService(db).list_organizations(status)]


@router.patch("/ngos/{org_id}/verify")
def verify_ngo(org_id: int, body: VerifyIn, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return org_to_dict(AdminService(db).verify_ngo(admin, org_id, body.decision))


@router.get("/reports")
def list_reports(status: Optional[str] = None, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [report_to_dict(r) for r in AdminService(db).list_reports(status)]


@router.patch("/listings/{listing_id}/remove")
def remove_listing(listing_id: int, body: ReasonIn, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return listing_to_dict(AdminService(db).remove_listing(admin, listing_id, body.reason))


@router.patch("/users/{user_id}/deactivate")
def deactivate_user(user_id: int, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return user_to_dict(AdminService(db).deactivate_user(admin, user_id))


@router.get("/activity")
def activity(admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [request_to_dict(r) for r in AdminService(db).activity()]


@router.get("/stats")
def stats(admin=Depends(admin_only), db: Session = Depends(get_db)):
    return AdminService(db).stats(admin)
