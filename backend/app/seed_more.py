"""Add MORE demo data on top of `python -m app.seed --demo`.

Run from the backend folder (after the normal seed has been run once):
    python -m app.seed_more

It is safe to run again: accounts that already exist are left alone, and
history is added only once per donor. Fresh open listings are added whenever a
donor has none still open (listings expire), so re-run it right before a demo.

It uses whichever database backend/.env points to.
Every new account has the password   Donor@12345  (donors)  or  Ngo@12345  (NGOs).
"""
from datetime import timedelta

from sqlalchemy import select

import app.models  # noqa: F401
from app.database import Base, engine, SessionLocal
from app.migrate import migrate
from app.models import (Allocation, DonationRequest, Donor, FoodListing, NGO, Organization,
                        PickupRecord, Review)
from app.models.common import utc_now
from app.seed import NGO_PROFILE, apply_profile, get_or_create

DONOR_PASSWORD = "Donor@12345"
NGO_PASSWORD = "Ngo@12345"

# ---------------------------------------------------------------- donors
DONORS = [
    {"name": "Margalla Hills Restaurant", "email": "margalla@shareplate.test", "donor_type": "RESTAURANT",
     "phone": "0301-2223334", "address": "F-10 Markaz, Islamabad", "lat": 33.6975, "lon": 73.0125,
     "opening_hours": "Mon - Sun: 12 PM - 12 AM",
     "bio": "Family restaurant that shares leftover dinner service trays every night."},
    {"name": "Savour Catering", "email": "savour@shareplate.test", "donor_type": "CATERER",
     "phone": "0302-3334445", "address": "Satellite Town, Rawalpindi", "lat": 33.6360, "lon": 73.0650,
     "opening_hours": "Mon - Sat: 9 AM - 9 PM",
     "bio": "Event caterer. After weddings and corporate lunches we donate the extra food."},
    {"name": "Green Basket Grocers", "email": "grocer@shareplate.test", "donor_type": "GROCERY",
     "phone": "0303-4445556", "address": "I-8 Markaz, Islamabad", "lat": 33.6690, "lon": 73.0750,
     "opening_hours": "Mon - Sun: 8 AM - 11 PM",
     "bio": "Neighbourhood grocer sharing fresh produce that is still good but past its shelf date."},
    {"name": "Sunrise Hotel", "email": "hotel@shareplate.test", "donor_type": "HOTEL",
     "phone": "0304-5556667", "address": "Blue Area, Islamabad", "lat": 33.7100, "lon": 73.0560,
     "opening_hours": "Open 24 hours",
     "bio": "City hotel donating buffet surplus after breakfast and dinner service."},
]

# ---------------------------------------------------------------- NGOs
NGOS = [
    {"name": "Roshni Welfare Foundation", "email": "roshni@shareplate.test", "verified": True,
     "org": {"org_name": "Roshni Welfare Foundation", "address": "H-8, Islamabad", "latitude": 33.6820,
             "longitude": 73.0480, "storage_capacity": 150, "required_quantity": 50}},
    {"name": "Akhuwat Care Kitchen", "email": "akhuwat@shareplate.test", "verified": True,
     "org": {"org_name": "Akhuwat Care Kitchen", "address": "Committee Chowk, Rawalpindi",
             "latitude": 33.6007, "longitude": 73.0679, "storage_capacity": 300, "required_quantity": 120}},
    {"name": "Hunger Free Pakistan", "email": "hungerfree@shareplate.test", "verified": True,
     "org": {"org_name": "Hunger Free Pakistan", "address": "G-11, Islamabad", "latitude": 33.6680,
             "longitude": 72.9870, "storage_capacity": 220, "required_quantity": 80}},
    {"name": "Al-Khidmat Shelter", "email": "khidmat@shareplate.test", "verified": False,
     "org": {"org_name": "Al-Khidmat Shelter", "address": "I-10, Islamabad", "latitude": 33.6430,
             "longitude": 73.0330, "storage_capacity": 90, "required_quantity": 30}},
]

# (food, category, quantity, hours until it expires)  - kept long so a demo day works
LISTINGS = {
    "margalla@shareplate.test": [
        ("Mutton karahi trays", "Meals", 30, 30), ("Naan basket (60 pcs)", "Bakery", 60, 28),
        ("Daal makhni", "Meals", 45, 36), ("Kheer cups", "Dessert", 50, 40),
    ],
    "savour@shareplate.test": [
        ("Wedding biryani trays", "Meals", 120, 30), ("Chicken qorma", "Meals", 70, 32),
        ("Mixed salad boxes", "Fruits and Vegetables", 40, 26), ("Gulab jamun trays", "Dessert", 80, 44),
    ],
    "grocer@shareplate.test": [
        ("Tomatoes and onions crate", "Fruits and Vegetables", 35, 46),
        ("Banana boxes", "Fruits and Vegetables", 28, 40),
        ("Packed milk cartons", "Dairy", 90, 36), ("Whole wheat bread", "Bakery", 55, 30),
    ],
    "hotel@shareplate.test": [
        ("Breakfast buffet parathas", "Bakery", 65, 26), ("Grilled chicken platters", "Meals", 48, 28),
        ("Fresh fruit platters", "Fruits and Vegetables", 32, 30), ("Fruit yogurt cups", "Dairy", 60, 34),
    ],
}

# (months ago, boxes, food, category) per donor - gives the charts some history
HISTORY = {
    "margalla@shareplate.test": [(5, 30, "Chicken karahi", "Meals"), (3, 45, "Daal chawal", "Meals"),
                                 (1, 35, "Naan baskets", "Bakery"), (0, 40, "Kheer cups", "Dessert")],
    "savour@shareplate.test": [(4, 110, "Event biryani", "Meals"), (3, 90, "Wedding qorma", "Meals"),
                               (2, 120, "Event rice trays", "Meals"), (0, 100, "Gulab jamun", "Dessert")],
    "grocer@shareplate.test": [(5, 40, "Potatoes crate", "Fruits and Vegetables"),
                               (2, 55, "Seasonal fruit crates", "Fruits and Vegetables"),
                               (1, 60, "Milk cartons", "Dairy")],
    "hotel@shareplate.test": [(4, 50, "Breakfast parathas", "Bakery"), (2, 65, "Buffet dinner trays", "Meals"),
                              (0, 45, "Fruit platters", "Fruits and Vegetables")],
}


def ensure_accounts(db):
    donors, orgs = {}, []
    for d in DONORS:
        data = {"name": d["name"], "email": d["email"], "password": DONOR_PASSWORD,
                "donor_type": d["donor_type"], "phone": d["phone"]}
        donor = get_or_create(db, Donor, data)
        apply_profile(donor, {"address": d["address"], "opening_hours": d["opening_hours"], "bio": d["bio"]})
        donor._lat, donor._lon = d["lat"], d["lon"]          # only used below, not stored on the user
        donors[d["email"]] = donor
    for n in NGOS:
        data = {"name": n["name"], "email": n["email"], "password": NGO_PASSWORD}
        ngo = get_or_create(db, NGO, data)
        if ngo.organization is None:
            db.add(Organization(user_id=ngo.user_id, **n["org"],
                                verification_status="VERIFIED" if n["verified"] else "UNVERIFIED"))
            db.flush()
            db.refresh(ngo)
        apply_profile(ngo, NGO_PROFILE)
        if n["verified"]:
            orgs.append(ngo.organization)
    return donors, orgs


def add_open_listings(db, donors):
    """Fresh listings for any new donor that has none still open."""
    now = utc_now()
    made = []
    for email, items in LISTINGS.items():
        donor = donors[email]
        still_open = db.scalars(select(FoodListing).where(
            FoodListing.donor_id == donor.user_id, FoodListing.expires_at > now,
            FoodListing._available_quantity > 0)).first()
        if still_open:
            continue
        for name, category, qty, hours in items:
            listing = FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=qty,
                                  prepared_at=now - timedelta(hours=1), expires_at=now + timedelta(hours=hours),
                                  pickup_address=donor.address, latitude=donor._lat, longitude=donor._lon)
            db.add(listing)
            made.append(listing)
    db.flush()
    if made:
        print(f"Created {len(made)} open listings")
    return made


def add_history(db, donors, orgs):
    """Completed donations over six months, spread across the verified NGOs (once per donor)."""
    now = utc_now()
    count = 0
    for email, rows in HISTORY.items():
        donor = donors[email]
        if db.scalars(select(FoodListing).where(FoodListing.donor_id == donor.user_id,
                                                FoodListing.status == "FULLY_ALLOCATED")).first():
            continue
        for i, (months_ago, boxes, name, category) in enumerate(rows):
            org = orgs[(i + len(email)) % len(orgs)]
            when = now - timedelta(days=30 * months_ago + 3)
            listing = FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=boxes,
                                  _available_quantity=0, prepared_at=when - timedelta(hours=2),
                                  expires_at=when + timedelta(hours=8), pickup_address=donor.address,
                                  latitude=donor._lat, longitude=donor._lon, status="FULLY_ALLOCATED",
                                  created_at=when)
            db.add(listing)
            db.flush()
            request = DonationRequest(listing_id=listing.listing_id, org_id=org.org_id,
                                      requested_quantity=boxes, status="APPROVED", created_at=when,
                                      decided_at=when)
            db.add(request)
            db.flush()
            allocation = Allocation(request_id=request.request_id, allocated_quantity=boxes,
                                    status="COMPLETED", allocated_at=when)
            db.add(allocation)
            db.flush()
            db.add(PickupRecord(allocation_id=allocation.allocation_id, status="COLLECTED",
                                scheduled_at=when, collected_at=when + timedelta(hours=3)))
            count += 1
    if count:
        print(f"Created {count} completed donations")


def add_pending_requests(db, listings, orgs):
    """A few waiting requests, so the donor has something to approve in the demo."""
    count = 0
    for i, listing in enumerate(listings):
        if i % 3 != 0 or not orgs:
            continue
        org = orgs[i % len(orgs)]
        qty = max(1, min(listing.quantity // 3, 20))
        db.add(DonationRequest(listing_id=listing.listing_id, org_id=org.org_id, requested_quantity=qty,
                               status="PENDING", reason="We are serving dinner to families tonight."))
        count += 1
    if count:
        print(f"Created {count} pending requests")


def add_reviews(db):
    """Star ratings for finished pickups, so the ratings have something to show."""
    ngo_says = ["Fresh food and an easy pickup.", "Generous portions, friendly staff.", None,
                "Packed well and ready on time.", "Very helpful, thank you!", None]
    donor_says = ["Punctual and respectful.", None, "Well organised, thank you.", None]
    ngo_stars, donor_stars = [5, 5, 4, 5, 4, 3, 5, 4], [5, 4, 5, 5, 4]
    added = 0
    pickups = db.scalars(select(PickupRecord).where(PickupRecord.status == "COLLECTED")
                         .order_by(PickupRecord.pickup_id)).all()
    for i, pickup in enumerate(pickups):
        if db.scalars(select(Review).where(Review.pickup_id == pickup.pickup_id)).first() is not None:
            continue
        request = pickup.allocation.request
        donor, ngo = request.listing.donor, request.organization.user
        db.add(Review(pickup_id=pickup.pickup_id, reviewer_id=ngo.user_id, reviewee_id=donor.user_id,
                      rating=ngo_stars[i % len(ngo_stars)], comment=ngo_says[i % len(ngo_says)]))
        db.add(Review(pickup_id=pickup.pickup_id, reviewer_id=donor.user_id, reviewee_id=ngo.user_id,
                      rating=donor_stars[i % len(donor_stars)], comment=donor_says[i % len(donor_says)]))
        added += 1
    if added:
        print(f"Created ratings for {added} finished pickups")


def seed_more():
    Base.metadata.create_all(engine)
    migrate()
    db = SessionLocal()
    try:
        donors, orgs = ensure_accounts(db)
        listings = add_open_listings(db, donors)
        add_history(db, donors, orgs)
        db.flush()
        add_reviews(db)
        add_pending_requests(db, listings, orgs)
        db.commit()
    finally:
        db.close()
    print("More demo data finished.")


if __name__ == "__main__":
    seed_more()
