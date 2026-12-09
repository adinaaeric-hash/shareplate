from sqlalchemy import select, func

from app.models import Allocation, DonationRequest, FoodListing
from app.models.common import utc_now
from app.services.analytics_service import AnalyticsService


class DashboardService:
    def __init__(self, db):
        self.db = db

    def impact(self):
        """FR-49: platform-wide impact numbers. One meal box counts as one meal."""
        total_listings = self.db.scalar(select(func.count()).select_from(FoodListing))
        done = self.db.execute(
            select(func.count(Allocation.allocation_id),
                   func.coalesce(func.sum(Allocation.allocated_quantity), 0))
            .where(Allocation.status == "COMPLETED")).one()
        ngos = self.db.scalar(
            select(func.count(func.distinct(DonationRequest.org_id)))
            .join(Allocation, Allocation.request_id == DonationRequest.request_id)
            .where(Allocation.status == "COMPLETED"))
        return {"total_listings": total_listings, "successful_donations": done[0],
                "total_quantity_distributed": int(done[1]), "participating_ngos": ngos,
                "estimated_meals": int(done[1])}

    def for_user(self, user):
        """FR-50: every role gets its own data (polymorphic get_dashboard_data)."""
        role_data = user.get_dashboard_data()
        role_data.update(AnalyticsService(self.db).for_user(user))   # charts, recent items, profile numbers
        return {"impact": self.impact(), "role_data": role_data}

    def history(self, user, start=None, end=None):
        """FR-51: completed donations, optionally limited to a date range."""
        stmt = (select(Allocation, DonationRequest, FoodListing)
                .join(DonationRequest, DonationRequest.request_id == Allocation.request_id)
                .join(FoodListing, FoodListing.listing_id == DonationRequest.listing_id)
                .where(Allocation.status == "COMPLETED"))
        if user.role == "DONOR":
            stmt = stmt.where(FoodListing.donor_id == user.user_id)
        elif user.role == "NGO":
            stmt = stmt.where(DonationRequest.org_id == (user.organization.org_id if user.organization else -1))
        rows = []
        for allocation, request, listing in self.db.execute(stmt):
            when = (allocation.pickup.collected_at if allocation.pickup else None) or allocation.allocated_at
            if start and when.date() < start:
                continue
            if end and when.date() > end:
                continue
            rows.append({"date": when.date().isoformat(), "food_name": listing.food_name,
                         "quantity": allocation.allocated_quantity,
                         "ngo_name": request.organization.org_name, "donor_name": listing.donor.name})
        rows.sort(key=lambda r: r["date"], reverse=True)
        return rows
