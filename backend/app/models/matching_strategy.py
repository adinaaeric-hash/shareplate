import math
from abc import ABC, abstractmethod

from app.config import MAX_DISTANCE_KM, URGENCY_WINDOW_HOURS, MATCH_WEIGHTS
from app.models.common import utc_now


def haversine_km(lat1, lon1, lat2, lon2):
    """Great-circle distance between two points in kilometres (FR-23)."""
    radius = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(d_lambda / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(a))


class MatchingStrategy(ABC):
    """Abstract base: subclasses decide how component scores are combined."""

    def __init__(self, weights=None, max_distance_km=MAX_DISTANCE_KM,
                 urgency_window_hours=URGENCY_WINDOW_HOURS):
        self.weights = weights or dict(MATCH_WEIGHTS)
        self.max_distance_km = max_distance_km
        self.urgency_window_hours = urgency_window_hours

    # ---- helpers shared by every strategy ----
    def distance_km(self, listing, ngo):
        org = ngo.organization
        if org is None or None in (org.latitude, org.longitude, listing.latitude, listing.longitude):
            return None   # unknown distance
        return haversine_km(float(listing.latitude), float(listing.longitude),
                            float(org.latitude), float(org.longitude))

    def is_eligible(self, listing, ngo, now=None):
        """FR-22 / FR-23 / FR-27: only show food this NGO can really get."""
        now = now or utc_now()
        if not listing.is_available(now) or not ngo.can_request():
            return False
        prefs = ngo.organization.category_prefs
        if prefs:
            wanted = {p.strip().lower() for p in prefs.split(",") if p.strip()}
            if wanted and listing.category.lower() not in wanted:
                return False
        distance = self.distance_km(listing, ngo)
        return distance is None or distance <= self.max_distance_km

    def component_scores(self, listing, ngo, now=None):
        """Each score is between 0 and 100 (Appendix A)."""
        now = now or utc_now()
        distance = self.distance_km(listing, ngo)
        distance_score = 0.0 if distance is None else 100 * (1 - distance / self.max_distance_km)

        hours_left = (listing.expires_at - now).total_seconds() / 3600
        urgency_score = 100 * (1 - hours_left / self.urgency_window_hours)

        available = listing.available_quantity
        required = ngo.required_quantity
        quantity_score = 100.0 if not required else 100 * min(available, required) / required

        needed = min(available, required) if required else available
        free = ngo.free_capacity()
        capacity_score = 100.0 if needed == 0 or free >= needed else 100 * free / needed

        clamp = lambda x: max(0.0, min(100.0, x))
        return {"distance": clamp(distance_score), "urgency": clamp(urgency_score),
                "quantity": clamp(quantity_score), "capacity": clamp(capacity_score)}

    @abstractmethod
    def calculate_score(self, listing, ngo, now=None):
        """Return the matching score (0-100) for this listing and NGO."""


class WeightedScoreStrategy(MatchingStrategy):
    """0.35 Distance + 0.35 Urgency + 0.20 Quantity + 0.10 Capacity."""

    def calculate_score(self, listing, ngo, now=None):
        scores = self.component_scores(listing, ngo, now)
        return sum(self.weights[name] * scores[name] for name in scores)


class UrgencyFirstStrategy(MatchingStrategy):
    """Food closest to expiry comes first; distance only breaks near-ties."""

    def calculate_score(self, listing, ngo, now=None):
        scores = self.component_scores(listing, ngo, now)
        return 0.8 * scores["urgency"] + 0.2 * scores["distance"]
