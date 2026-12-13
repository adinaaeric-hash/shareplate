"""Create the first administrator (and optional demo data).

Run from the backend folder:
    python -m app.seed            # administrator only
    python -m app.seed --demo     # administrator + demo donor, NGOs and listings
"""
import sys
from datetime import timedelta

from sqlalchemy import select

import app.models  # noqa: F401
from app.database import Base, engine, SessionLocal
from app.migrate import migrate
from app.models import Admin, Allocation, DonationRequest, Donor, FoodListing, NGO, Organization, PickupRecord, User
from app.models.common import utc_now

ADMIN = {"name": "Administrator", "email": "admin@shareplate.test", "password": "Admin@12345"}
DONOR = {"name": "Kabul Bakery", "email": "donor@shareplate.test", "password": "Donor@12345",
         "donor_type": "BAKERY", "phone": "0300-4567890"}
NGOS = [
    {"name": "Edhi Helpers", "email": "ngo@shareplate.test", "password": "Ngo@12345", "verified": True,
     "org": {"org_name": "Edhi Helpers", "address": "G-9, Islamabad", "latitude": 33.7215, "longitude": 73.0433,
             "storage_capacity": 200, "required_quantity": 40}},
    {"name": "New Hope Trust", "email": "ngo2@shareplate.test", "password": "Ngo@12345", "verified": False,
     "org": {"org_name": "New Hope Trust", "address": "Saddar, Rawalpindi", "latitude": 33.5970,
             "longitude": 73.0479, "storage_capacity": 80, "required_quantity": 20}},
]


# Real photographs (Unsplash licence). They are only links, so nothing is stored in the database.
PHOTO = "https://images.unsplash.com/photo-{}?auto=format&fit=crop&w=1200&q=70"
DONOR_PROFILE = {"address": "F-7 Markaz, Islamabad", "opening_hours": "Mon - Sun: 7 AM - 10 PM",
                 "website": "https://example.com/kabul-bakery",
                 "bio": "A family bakery sharing every evening's unsold bread and pastries with the community.",
                 "image_url": PHOTO.format("1773780413018-5cefe827c029")}
NGO_PROFILE = {"bio": "Working for a hunger-free community and a healthier planet.",
               "image_url": PHOTO.format("1599059813005-11265ba4b4ce")}
ADMIN_PROFILE = {"bio": "Keeps SharePlate trustworthy: verifies NGOs and reviews reported food."}
# (months ago, boxes, food, category) - gives the dashboard charts some history to show
HISTORY = [(5, 25, "Brown bread", "Bakery"), (4, 40, "Vegetable pulao", "Meals"), (3, 30, "Dinner rolls", "Bakery"),
           (2, 55, "Chicken karahi trays", "Meals"), (1, 45, "Seasonal fruit crates", "Fruits and Vegetables"),
           (0, 35, "Assorted pastries", "Bakery")]


def apply_profile(user, details):
    for key, value in details.items():
        if getattr(user, key) is None:
            setattr(user, key, value)


def seed_history(db, donor, ngo):
    """Completed donations spread over the last six months (only once, and only for the demo)."""
    if db.scalars(select(Allocation)).first() or ngo.organization is None:
        return
    now = utc_now()
    for months_ago, boxes, name, category in HISTORY:
        when = now - timedelta(days=30 * months_ago + 2)
        listing = FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=boxes,
                              _available_quantity=0, prepared_at=when - timedelta(hours=2),
                              expires_at=when + timedelta(hours=6), pickup_address=donor.address,
                              latitude=33.719, longitude=73.056, status="FULLY_ALLOCATED", created_at=when)
        db.add(listing)
        db.flush()
        request = DonationRequest(listing_id=listing.listing_id, org_id=ngo.organization.org_id,
                                  requested_quantity=boxes, status="APPROVED", created_at=when,
                                  decided_at=when)
        db.add(request)
        db.flush()
        allocation = Allocation(request_id=request.request_id, allocated_quantity=boxes, status="COMPLETED",
                                allocated_at=when)
        db.add(allocation)
        db.flush()
        db.add(PickupRecord(allocation_id=allocation.allocation_id, status="COLLECTED", scheduled_at=when,
                            collected_at=when + timedelta(hours=3)))
    print("Created demo donation history")


def get_or_create(db, cls, data):
    user = db.scalar(select(User).where(User.email == data["email"]))
    if user is None:
        user = cls(**data)
        db.add(user)
        db.flush()
        print(f"Created {cls.__name__}: {data['email']}")
    return user


def seed(demo=False):
    Base.metadata.create_all(engine)       # does nothing for tables that already exist
    migrate()                              # adds the profile columns to an older Users table
    db = SessionLocal()
    try:
        apply_profile(get_or_create(db, Admin, ADMIN), ADMIN_PROFILE)
        if demo:
            donor = get_or_create(db, Donor, DONOR)
            apply_profile(donor, DONOR_PROFILE)
            for entry in NGOS:
                data = {k: v for k, v in entry.items() if k not in ("org", "verified")}
                ngo = get_or_create(db, NGO, data)
                if ngo.organization is None:
                    db.add(Organization(user_id=ngo.user_id, **entry["org"],
                                        verification_status="VERIFIED" if entry["verified"] else "UNVERIFIED"))
                    db.flush()
                    db.refresh(ngo)
                apply_profile(ngo, NGO_PROFILE)
            now = utc_now()
            # add fresh sample listings whenever none are still open (older ones expire after a few hours)
            if not db.scalars(select(FoodListing).where(FoodListing.expires_at > now,
                                                        FoodListing._available_quantity > 0)).first():
                samples = [
                    ("Fresh bread loaves", "Bakery", 60, 5, "F-7 Markaz, Islamabad", 33.7190, 73.0560),
                    ("Chicken biryani trays", "Meals", 40, 3, "Saddar, Rawalpindi", 33.5970, 73.0479),
                    ("Assorted pastries", "Bakery", 30, 10, "Blue Area, Islamabad", 33.7100, 73.0560),
                    ("Vegetable rice", "Meals", 80, 20, "Gulberg, Lahore (far away)", 31.5204, 74.3587),
                    ("Fresh vegetable crates", "Fruits and Vegetables", 25, 12, "I-8 Markaz, Islamabad", 33.6690, 73.0750),
                ]
                for name, category, qty, hours, address, lat, lon in samples:
                    db.add(FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=qty,
                                       prepared_at=now - timedelta(hours=1), expires_at=now + timedelta(hours=hours),
                                       pickup_address=address, latitude=lat, longitude=lon))
                print("Created demo listings")
            seed_history(db, donor, db.scalar(select(NGO).where(NGO.email == NGOS[0]["email"])))
        db.commit()
    finally:
        db.close()
    print("Seed finished.")


if __name__ == "__main__":
    seed(demo="--demo" in sys.argv)
