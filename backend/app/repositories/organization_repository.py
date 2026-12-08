from sqlalchemy import select

from app.models import Organization


class OrganizationRepository:
    def __init__(self, db):
        self.db = db

    def get_by_id(self, org_id):
        return self.db.get(Organization, org_id)

    def get_by_user_id(self, user_id):
        return self.db.scalar(select(Organization).where(Organization.user_id == user_id))

    def add(self, organization):
        self.db.add(organization)
        self.db.flush()
        return organization

    def list_all(self, status=None):
        stmt = select(Organization).order_by(Organization.org_id)
        if status:
            stmt = stmt.where(Organization.verification_status == status)
        return list(self.db.scalars(stmt))
