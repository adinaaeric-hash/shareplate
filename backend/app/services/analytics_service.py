"""Chart and profile numbers for the dashboards.

Everything is computed in plain Python from the ORM objects so it behaves the same on
SQL Server and SQLite. One meal box counts as one meal (same rule as DashboardService.impact).
"""
from sqlalchemy import select

from app.analytics_utils import last_months, month_labels, bucket_by_month, percent
from app.models import Allocation, DonationRequest, FoodListing, ListingReport, Organization, User
from app.models.common import utc_now
from app.serializers import iso

TREND_MONTHS = 6
ROLE_LABEL = {"DONOR": "restaurant", "NGO": "NGO", "ADMIN": "administrator"}


class AnalyticsService:
    def __init__(self, db, months=TREND_MONTHS):
        self.db = db
        self.months = last_months(months)

    # ---------- helpers ----------
    def _chart(self, **series):
        """series: name -> list of (datetime, amount). Returns {labels, series:[{name, values}]}."""
        return {"labels": month_labels(self.months),
                "series": [{"name": name.replace("_", " "), "values": bucket_by_month(items, self.months)}
                           for name, items in series.items()]}

    @staticmethod
    def _totals(pairs, limit=None):
        """[(label, amount)] -> [{label, value}] sorted from biggest to smallest."""
        totals = {}
        for label, amount in pairs:
            totals[label] = totals.get(label, 0) + amount
        rows = [{"label": k, "value": v} for k, v in sorted(totals.items(), key=lambda kv: -kv[1])]
        return rows[:limit] if limit else rows

    def _completed(self):
        """Every completed donation as a plain dictionary."""
        rows = []
        for allocation in self.db.scalars(select(Allocation).where(Allocation.status == "COMPLETED")):
            request = allocation.request
            listing = request.listing
            when = (allocation.pickup.collected_at if allocation.pickup else None) or allocation.allocated_at
            rows.append({"when": when, "quantity": allocation.allocated_quantity,
                         "food_name": listing.food_name, "category": listing.category,
                         "donor_id": listing.donor_id, "donor_name": listing.donor.name,
                         "org_id": request.org_id, "ngo_name": request.organization.org_name})
        return rows

    @staticmethod
    def _recent(done, limit=5):
        rows = sorted(done, key=lambda r: r["when"], reverse=True)[:limit]
        return [{"food_name": r["food_name"], "category": r["category"], "quantity": r["quantity"],
                 "ngo_name": r["ngo_name"], "donor_name": r["donor_name"], "date": iso(r["when"])}
                for r in rows]

    @staticmethod
    def _count_by(items, key):
        counts = {}
        for item in items:
            counts[key(item)] = counts.get(key(item), 0) + 1
        return counts

    # ---------- entry point ----------
    def for_user(self, user):
        if user.role == "DONOR":
            return self.donor(user)
        if user.role == "NGO":
            return self.ngo(user)
        if user.role == "ADMIN":
            return self.admin()
        return {}

    # ---------- restaurant / donor ----------
    def donor(self, user):
        done = [r for r in self._completed() if r["donor_id"] == user.user_id]
        listings = [l for l in user.listings if l.status != FoodListing.REMOVED]
        boxes = sum(r["quantity"] for r in done)
        listed = sum(l.quantity for l in listings)
        newest = sorted(listings, key=lambda l: l.created_at, reverse=True)[:4]
        return {
            "boxes_donated": boxes,
            "meals_provided": boxes,
            "active_listings": sum(1 for l in listings if l.status == FoodListing.AVAILABLE and not l.is_expired()),
            "ngos_helped": len({r["org_id"] for r in done}),
            "collection_rate": percent(boxes, listed),
            "trend": self._chart(Listed=[(l.created_at, l.quantity) for l in listings],
                                 Collected=[(r["when"], r["quantity"]) for r in done]),
            "categories": self._totals((r["category"], r["quantity"]) for r in done),
            "recent_donations": self._recent(done),
            "recent_listings": [{"listing_id": l.listing_id, "food_name": l.food_name, "category": l.category,
                                 "quantity": l.quantity, "available_quantity": l.available_quantity,
                                 "status": l.status, "expires_at": iso(l.expires_at),
                                 "image_url": l.image_url} for l in newest],
        }

    # ---------- NGO ----------
    def ngo(self, user):
        org = user.organization
        if org is None:
            return {"trend": self._chart(), "categories": [], "recent_donations": [], "available_now": []}
        done = [r for r in self._completed() if r["org_id"] == org.org_id]
        requests = list(org.requests)
        decided = [r for r in requests if r.status != DonationRequest.PENDING]
        approved = [r for r in requests if r.status == DonationRequest.APPROVED]
        boxes = sum(r["quantity"] for r in done)
        capacity = org.storage_capacity or 0
        free = user.free_capacity()

        now = utc_now()
        open_listings = self.db.scalars(
            select(FoodListing).where(FoodListing.status == FoodListing.AVAILABLE, FoodListing.expires_at > now)
            .order_by(FoodListing.created_at.desc()).limit(20))
        available = [{"listing_id": l.listing_id, "food_name": l.food_name, "category": l.category,
                      "donor_name": l.donor.name, "available_quantity": l.available_quantity,
                      "expires_at": iso(l.expires_at), "created_at": iso(l.created_at), "status": l.status,
                      "image_url": l.image_url}
                     for l in open_listings if l.available_quantity > 0][:4]
        return {
            "org_name": org.org_name,
            "address": org.address,
            "boxes_received": boxes,
            "meals_received": boxes,
            "distributions": len(done),
            "success_rate": percent(len(approved), len(decided)),
            "storage_capacity": capacity,
            "storage_used": max(capacity - free, 0),
            "donors_helped_by": len({r["donor_id"] for r in done}),
            "trend": self._chart(Requested=[(r.created_at, r.requested_quantity) for r in requests],
                                 Received=[(r["when"], r["quantity"]) for r in done]),
            "categories": self._totals((r["category"], r["quantity"]) for r in done),
            "recent_donations": self._recent(done),
            "available_now": available,
        }

    # ---------- administrator ----------
    def admin(self):
        users = list(self.db.scalars(select(User)))
        orgs = list(self.db.scalars(select(Organization)))
        listings = list(self.db.scalars(select(FoodListing)))
        requests = list(self.db.scalars(select(DonationRequest)))
        done = self._completed()
        open_reports = len(list(self.db.scalars(select(ListingReport).where(ListingReport.status == "OPEN"))))
        boxes = sum(r["quantity"] for r in done)

        growth = {"Restaurants": [(u.created_at, 1) for u in users if u.role == "DONOR"],
                  "NGOs": [(u.created_at, 1) for u in users if u.role == "NGO"]}
        activities = []
        for u in users:
            if u.role != "ADMIN":
                activities.append((u.created_at, "user", f"New {ROLE_LABEL[u.role]} registered: {u.name}"))
        for r in requests:
            activities.append((r.created_at, "request",
                               f"{r.organization.org_name} requested {r.requested_quantity} x {r.listing.food_name}"))
        for r in done:
            activities.append((r["when"], "donation",
                               f"{r['ngo_name']} collected {r['quantity']} x {r['food_name']} from {r['donor_name']}"))
        for l in listings:
            activities.append((l.created_at, "listing", f"{l.donor.name} listed {l.quantity} x {l.food_name}"))
        activities.sort(key=lambda a: a[0], reverse=True)

        return {
            "restaurants": sum(1 for u in users if u.role == "DONOR"),
            "verified_ngos": sum(1 for o in orgs if o.verification_status == Organization.VERIFIED),
            "boxes_distributed": boxes,
            "meals_provided": boxes,
            "open_reports": open_reports,
            "trend": self._chart(Listed=[(l.created_at, l.quantity) for l in listings],
                                 Distributed=[(r["when"], r["quantity"]) for r in done]),
            "growth": self._chart(**growth),
            "listings_by_status": self._count_by(listings, lambda l: l.status),
            "requests_by_status": self._count_by(requests, lambda r: r.status),
            "categories": self._totals((r["category"], r["quantity"]) for r in done),
            "top_restaurants": self._totals(((r["donor_name"], r["quantity"]) for r in done), 5),
            "top_ngos": self._totals(((r["ngo_name"], r["quantity"]) for r in done), 5),
            "recent_activities": [{"kind": k, "text": t, "when": iso(w)} for w, k, t in activities[:8]],
        }
