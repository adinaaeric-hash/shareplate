from app.exceptions import NotFoundError, ValidationError
from app.models import SystemNotification
from app.repositories.listing_repository import ListingRepository
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.report_repository import ReportRepository
from app.repositories.request_repository import RequestRepository
from app.repositories.user_repository import UserRepository
from app.services.audit_service import AuditService
from app.services.dashboard_service import DashboardService
from app.services.listing_service import ListingService
from app.services.notification_service import NotificationService
from app.validators import validate_choice, validate_reason


class AdminService:
    def __init__(self, db):
        self.db = db
        self.users = UserRepository(db)
        self.orgs = OrganizationRepository(db)
        self.reports = ReportRepository(db)
        self.notifications = NotificationService(db)
        self.audit = AuditService(db)

    def list_users(self, role=None):
        role = validate_choice(role, "role", ("DONOR", "NGO", "ADMIN"))
        return self.users.list_all(role.upper() if role else None)

    def list_organizations(self, status=None):
        status = validate_choice(status, "status", ("UNVERIFIED", "VERIFIED", "REJECTED"))
        return self.orgs.list_all(status.upper() if status else None)

    def verify_ngo(self, admin, org_id, decision):
        org = self.orgs.get_by_id(org_id)
        if org is None:
            raise NotFoundError("Organization not found.")
        decision = validate_choice(decision, "decision", ("VERIFIED", "REJECTED"), required=True)
        admin.verify_ngo(org.user, decision)
        self.audit.log(admin, f"NGO_{decision}", org.org_name)
        self.notifications.notify(SystemNotification(
            org.user_id, message=f"Your organization was {org.verification_status.lower()} by the administrator."))
        self.db.commit()
        return org

    def list_reports(self, status=None):
        status = validate_choice(status, "status", ("OPEN", "REVIEWED"))
        return self.reports.list_all(status.upper() if status else None)

    def remove_listing(self, admin, listing_id, reason):
        reason = validate_reason(reason)
        listing = ListingRepository(self.db).get(listing_id)
        if listing is None:
            raise NotFoundError("Listing not found.")
        admin.remove_listing(listing, reason)
        self.audit.log(admin, "LISTING_REMOVED", listing.food_name, reason)
        ListingService(self.db).close_listing(
            listing, reason, f"Your listing '{listing.food_name}' was removed by an administrator: {reason}")
        for report in listing.reports:
            report.status = "REVIEWED"
        self.db.commit()
        return listing

    def deactivate_user(self, admin, user_id):
        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found.")
        if user.user_id == admin.user_id or user.role == "ADMIN":
            raise ValidationError("Administrator accounts cannot be deactivated.")
        user.is_active = False
        self.audit.log(admin, "USER_DEACTIVATED", f"{user.name} ({user.email})")
        self.db.commit()
        return user

    def activity(self):
        return RequestRepository(self.db).list_recent(20)

    def stats(self, admin):
        return DashboardService(self.db).for_user(admin)
