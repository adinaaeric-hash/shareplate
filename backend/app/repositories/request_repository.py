from sqlalchemy import select

from app.models import DonationRequest, FoodListing


class RequestRepository:
    def __init__(self, db):
        self.db = db

    def get(self, request_id):
        return self.db.get(DonationRequest, request_id)

    def add(self, request):
        self.db.add(request)
        self.db.flush()
        return request

    def list_for_donor(self, donor_id):
        stmt = (select(DonationRequest).join(FoodListing, FoodListing.listing_id == DonationRequest.listing_id)
                .where(FoodListing.donor_id == donor_id).order_by(DonationRequest.created_at.desc()))
        return list(self.db.scalars(stmt))

    def list_for_org(self, org_id):
        stmt = (select(DonationRequest).where(DonationRequest.org_id == org_id)
                .order_by(DonationRequest.created_at.desc()))
        return list(self.db.scalars(stmt))

    def has_pending(self, listing_id, org_id):
        stmt = select(DonationRequest.request_id).where(
            DonationRequest.listing_id == listing_id, DonationRequest.org_id == org_id,
            DonationRequest.status == DonationRequest.PENDING)
        return self.db.scalar(stmt) is not None

    def list_recent(self, limit=20):
        return list(self.db.scalars(select(DonationRequest)
                                    .order_by(DonationRequest.created_at.desc()).limit(limit)))
