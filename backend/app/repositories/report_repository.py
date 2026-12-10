from sqlalchemy import select

from app.models import ListingReport


class ReportRepository:
    def __init__(self, db):
        self.db = db

    def add(self, report):
        self.db.add(report)
        self.db.flush()
        return report

    def list_all(self, status=None):
        stmt = select(ListingReport).order_by(ListingReport.created_at.desc())
        if status:
            stmt = stmt.where(ListingReport.status == status)
        return list(self.db.scalars(stmt))
