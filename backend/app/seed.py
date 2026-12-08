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
from app.models import Admin, Donor, FoodListing, NGO, Organization, User
from app.models.common import utc_now

ADMIN = {"name": "Administrator", "email": "admin@shareplate.test", "password": "Admin@12345"}
DONOR = {"name": "Kabul Bakery", "email": "donor@shareplate.test", "password": "Donor@12345",
         "donor_type": "BAKERY", "phone": "0300-1111111"}
NGOS = [
    {"name": "Edhi Helpers", "email": "ngo@shareplate.test", "password": "Ngo@12345", "verified": True,
     "org": {"org_name": "Edhi Helpers", "address": "G-9, Islamabad", "latitude": 33.7215, "longitude": 73.0433,
             "storage_capacity": 200, "required_quantity": 40}},
    {"name": "New Hope Trust", "email": "ngo2@shareplate.test", "password": "Ngo@12345", "verified": False,
     "org": {"org_name": "New Hope Trust", "address": "Saddar, Rawalpindi", "latitude": 33.5970,
             "longitude": 73.0479, "storage_capacity": 80, "required_quantity": 20}},
]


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
    db = SessionLocal()
    try:
        get_or_create(db, Admin, ADMIN)
        if demo:
            donor = get_or_create(db, Donor, DONOR)
            for entry in NGOS:
                data = {k: v for k, v in entry.items() if k not in ("org", "verified")}
                ngo = get_or_create(db, NGO, data)
                if ngo.organization is None:
                    db.add(Organization(user_id=ngo.user_id, **entry["org"],
                                        verification_status="VERIFIED" if entry["verified"] else "UNVERIFIED"))
            if not db.scalars(select(FoodListing)).first():
                now = utc_now()
                samples = [
                    ("Fresh bread loaves", "Bakery", 60, 5, "F-7 Markaz, Islamabad", 33.7190, 73.0560),
                    ("Chicken biryani trays", "Meals", 40, 3, "Saddar, Rawalpindi", 33.5970, 73.0479),
                    ("Assorted pastries", "Bakery", 30, 10, "Blue Area, Islamabad", 33.7100, 73.0560),
                    ("Vegetable rice", "Meals", 80, 20, "Gulberg, Lahore (far away)", 31.5204, 74.3587),
                ]
                for name, category, qty, hours, address, lat, lon in samples:
                    db.add(FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=qty,
                                       prepared_at=now - timedelta(hours=1), expires_at=now + timedelta(hours=hours),
                                       pickup_address=address, latitude=lat, longitude=lon))
                print("Created demo listings")
        db.commit()
    finally:
        db.close()
    print("Seed finished.")


if __name__ == "__main__":
    seed(demo="--demo" in sys.argv)
