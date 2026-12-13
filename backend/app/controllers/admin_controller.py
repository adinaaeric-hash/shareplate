from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_role
from app.schemas import VerifyIn, ReasonIn
from app.serializers import user_to_dict, org_to_dict, org_review_dict, report_to_dict, listing_to_dict, request_to_dict, review_to_dict, reset_to_dict, audit_to_dict
from app.services.admin_service import AdminService
from app.services.audit_service import AuditService
from app.services.password_reset_service import PasswordResetService
from app.services.review_service import ReviewService
from app.validators import validate_choice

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


@router.get("/review-reports")
def list_review_reports(status: Optional[str] = None, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [review_to_dict(r, include_report=True) for r in ReviewService(db).reported(status)]


@router.patch("/review-reports/{review_id}/review")
def mark_review_report_reviewed(review_id: int, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return review_to_dict(ReviewService(db).mark_report_reviewed(admin, review_id), include_report=True)


@router.get("/password-resets")
def list_password_resets(status: Optional[str] = None, admin=Depends(admin_only), db: Session = Depends(get_db)):
    status = validate_choice(status, "status", ("OPEN", "DONE", "DISMISSED"))
    return [reset_to_dict(i) for i in PasswordResetService(db).list(status)]


@router.post("/password-resets/{request_id}/issue")
def issue_temporary_password(request_id: int, admin=Depends(admin_only), db: Session = Depends(get_db)):
    """Sets a random temporary password and returns it once, so the administrator can pass it on."""
    item, temporary = PasswordResetService(db).issue(admin, request_id)
    return {**reset_to_dict(item), "temporary_password": temporary}


@router.patch("/password-resets/{request_id}/dismiss")
def dismiss_password_reset(request_id: int, admin=Depends(admin_only), db: Session = Depends(get_db)):
    return reset_to_dict(PasswordResetService(db).dismiss(admin, request_id))


@router.get("/audit-log")
def audit_log(admin=Depends(admin_only), db: Session = Depends(get_db)):
    return [audit_to_dict(e) for e in AuditService(db).recent()]
