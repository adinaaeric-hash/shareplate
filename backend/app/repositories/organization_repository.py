from sqlalchemy import func, select

from app.models import Organization


class OrganizationRepository:
    def __init__(self, db):
        self.db = db

    def get_by_id(self, org_id):
        return self.db.get(Organization, org_id)

    def get_by_user_id(self, user_id):
        return self.db.scalar(select(Organization).where(Organization.user_id == user_id))

    def get_by_registration_no(self, registration_no, exclude_org_id=None):
        """Another organization that already uses this registration number (case-insensitive), if any."""
        stmt = select(Organization).where(func.lower(Organization.registration_no) == registration_no.lower())
        if exclude_org_id is not None:
            stmt = stmt.where(Organization.org_id != exclude_org_id)
        return self.db.scalars(stmt).first()

    def add(self, organization):
        self.db.add(organization)
        self.db.flush()
        return organization

    def list_all(self, status=None):
        stmt = select(Organization).order_by(Organization.org_id)
        if status:
            stmt = stmt.where(Organization.verification_status == status)
        return list(self.db.scalars(stmt))
