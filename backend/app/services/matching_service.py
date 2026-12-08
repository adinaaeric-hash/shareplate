from app.models.common import utc_now
from app.models.matching_strategy import WeightedScoreStrategy, UrgencyFirstStrategy
from app.repositories.listing_repository import ListingRepository

STRATEGIES = {"weighted": WeightedScoreStrategy, "urgency": UrgencyFirstStrategy}


class MatchingService:
    """Builds the ranked list of recommendations for an NGO (FR-22 to FR-28)."""

    def __init__(self, db, strategy=None):
        self.db = db
        self.strategy = strategy or WeightedScoreStrategy()

    def set_strategy(self, strategy):
        self.strategy = strategy

    def recommend(self, ngo, listings=None, now=None):
        now = now or utc_now()
        if listings is None:
            listings = ListingRepository(self.db).list_available(now)
        matches = []
        for listing in listings:                      # loop over every candidate
            if not self.strategy.is_eligible(listing, ngo, now):
                continue
            matches.append({
                "listing": listing,
                "score": self.strategy.calculate_score(listing, ngo, now),
                "distance_km": self.strategy.distance_km(listing, ngo),
                "hours_left": (listing.expires_at - now).total_seconds() / 3600,
                "scores": self.strategy.component_scores(listing, ngo, now),
            })
        # highest score first; earlier expiry breaks ties (FR-26)
        matches.sort(key=lambda m: (-m["score"], m["listing"].expires_at))
        return matches
