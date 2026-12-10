from datetime import timedelta

from sqlalchemy import select

from app.models import FoodListing, DonationRequest, Allocation


class ListingRepository:
    def __init__(self, db):
        self.db = db

    def get(self, listing_id):
        return self.db.get(FoodListing, listing_id)

    def get_for_update(self, listing_id):
        """Load a listing and lock its row so two approvals cannot run together (FR-38)."""
        stmt = (select(FoodListing).where(FoodListing.listing_id == listing_id)
                .with_for_update().execution_options(populate_existing=True))
        return self.db.scalar(stmt)

    def add(self, listing):
        self.db.add(listing)
        self.db.flush()
        return listing

    def list_by_donor(self, donor_id):
        stmt = (select(FoodListing).where(FoodListing.donor_id == donor_id)
                .order_by(FoodListing.created_at.desc()))
        return list(self.db.scalars(stmt))

    def list_available(self, now):
        stmt = (select(FoodListing)
                .where(FoodListing.status == FoodListing.AVAILABLE,
                       FoodListing.expires_at > now,
                       FoodListing._available_quantity > 0)
                .order_by(FoodListing.expires_at))
        return list(self.db.scalars(stmt))

    def expire_overdue(self, now):
        """FR-16: mark listings Expired once their expiry time has passed."""
        stmt = select(FoodListing).where(
            FoodListing.status.in_([FoodListing.AVAILABLE, FoodListing.FULLY_ALLOCATED]),
            FoodListing.expires_at <= now)
        count = 0
        for listing in self.db.scalars(stmt):
            listing.status = FoodListing.EXPIRED
            count += 1
        return count

    def with_active_allocations_expiring(self, now, hours):
        """Listings with active allocations that expire within the next `hours`."""
        stmt = (select(FoodListing).join(DonationRequest, DonationRequest.listing_id == FoodListing.listing_id)
                .join(Allocation, Allocation.request_id == DonationRequest.request_id)
                .where(Allocation.status == "ACTIVE",
                       FoodListing.expires_at > now,
                       FoodListing.expires_at <= now + timedelta(hours=hours))
                .distinct())
        return list(self.db.scalars(stmt))
