from sqlalchemy import select

from app.models import PickupRecord, Allocation, DonationRequest, FoodListing


class PickupRepository:
    def __init__(self, db):
        self.db = db

    def get(self, pickup_id):
        return self.db.get(PickupRecord, pickup_id)

    def _base(self):
        return (select(PickupRecord)
                .join(Allocation, Allocation.allocation_id == PickupRecord.allocation_id)
                .join(DonationRequest, DonationRequest.request_id == Allocation.request_id)
                .join(FoodListing, FoodListing.listing_id == DonationRequest.listing_id))

    def list_for_donor(self, donor_id):
        return list(self.db.scalars(self._base().where(FoodListing.donor_id == donor_id)
                                    .order_by(PickupRecord.scheduled_at.desc())))

    def list_for_org(self, org_id):
        return list(self.db.scalars(self._base().where(DonationRequest.org_id == org_id)
                                    .order_by(PickupRecord.scheduled_at.desc())))
