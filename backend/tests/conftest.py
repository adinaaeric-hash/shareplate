from datetime import timedelta

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
import app.models  # noqa: F401  (registers every table)
from app.models import Donor, NGO, Organization, FoodListing
from app.models.common import utc_now


@pytest.fixture()
def session():
    """A fresh in-memory SQLite database for every test."""
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine)()
    yield db
    db.close()


@pytest.fixture()
def donor(session):
    d = Donor(name="Ali Bakery", email="ali@example.com", password="secret123", donor_type="BAKERY")
    session.add(d)
    session.flush()
    return d


@pytest.fixture()
def ngo(session):
    n = NGO(name="Food Helpers", email="help@example.com", password="secret123")
    session.add(n)
    session.flush()
    org = Organization(user_id=n.user_id, org_name="Food Helpers", storage_capacity=100,
                       required_quantity=50, verification_status="VERIFIED")
    session.add(org)
    session.flush()
    return n


@pytest.fixture()
def listing(session, donor):
    now = utc_now()
    item = donor.create_listing({
        "food_name": "Bread", "category": "Bakery", "quantity": 50,
        "prepared_at": now, "expires_at": now + timedelta(hours=6),
    })
    session.add(item)
    session.flush()
    return item
