from datetime import timedelta

import pytest

from app.exceptions import (
    AuthorizationError,
    ExpiredListingError,
    InsufficientQuantityError,
    InvalidStatusTransitionError,
    ValidationError,
)
from app.models import (
    Admin, ApprovalNotification, Donor, DonationRequest, ExpiryNotification,
    NGO, RejectionNotification, RequestNotification, User,
)
from app.models.common import utc_now


def make_request(session, listing, ngo, qty):
    req = DonationRequest(listing=listing, organization=ngo.organization, requested_quantity=qty)
    session.add(req)
    session.flush()
    return req


# ---------- User ----------
def test_password_is_hashed_and_verified(donor):
    assert donor._password_hash != "secret123"
    assert donor.verify_password("secret123")
    assert not donor.verify_password("wrong-password")


def test_short_password_is_rejected():
    with pytest.raises(ValidationError):
        Donor(name="X", email="x@example.com", password="short")


def test_roles_load_as_the_right_subclass(session, donor, ngo):
    session.expire_all()
    users = {u.email: u for u in session.query(User).all()}
    assert isinstance(users["ali@example.com"], Donor)
    assert isinstance(users["help@example.com"], NGO)


def test_polymorphic_dashboard_and_permissions(session, donor, ngo):
    admin = Admin(name="Admin", email="admin@example.com", password="secret123")
    session.add(admin)
    session.flush()
    for user, role in ((donor, "DONOR"), (ngo, "NGO"), (admin, "ADMIN")):
        assert user.get_dashboard_data()["role"] == role
        assert "dashboard:view" in user.get_permissions()
    assert "listing:create" in donor.get_permissions()
    assert "listing:create" not in ngo.get_permissions()


def test_base_user_methods_are_abstract():
    with pytest.raises(NotImplementedError):
        User().get_dashboard_data()


# ---------- FoodListing ----------
def test_listing_validation(donor):
    now = utc_now()
    good = {"food_name": "Rice", "category": "Meals", "quantity": 10,
            "prepared_at": now, "expires_at": now + timedelta(hours=2)}
    assert donor.create_listing(good).available_quantity == 10
    for change in ({"quantity": 0}, {"quantity": 1001}, {"food_name": ""},
                   {"expires_at": now - timedelta(hours=1)}):
        with pytest.raises(ValidationError):
            donor.create_listing({**good, **change})


def test_reserve_and_release(listing):
    listing.reserve(20)
    assert listing.available_quantity == 30
    listing.reserve(30)
    assert listing.status == "FULLY_ALLOCATED"
    listing.release(10)
    assert listing.available_quantity == 10
    assert listing.status == "AVAILABLE"


def test_cannot_reserve_more_than_available(listing):
    with pytest.raises(InsufficientQuantityError):
        listing.reserve(51)
    assert listing.available_quantity == 50


def test_cannot_reserve_expired_listing(listing):
    listing.expires_at = utc_now() - timedelta(minutes=1)
    with pytest.raises(ExpiredListingError):
        listing.reserve(5)


# ---------- DonationRequest / Allocation / Pickup ----------
def test_approve_creates_allocation_and_pickup(session, donor, ngo, listing):
    req = make_request(session, listing, ngo, 20)
    allocation = donor.approve_request(req)
    assert req.status == "APPROVED"
    assert allocation.allocated_quantity == 20
    assert allocation.pickup.status == "SCHEDULED"
    assert listing.available_quantity == 30


def test_over_allocation_is_refused_and_quantity_unchanged(session, donor, ngo, listing):
    donor.approve_request(make_request(session, listing, ngo, 35))
    second = make_request(session, listing, ngo, 20)
    with pytest.raises(InsufficientQuantityError):
        donor.approve_request(second)
    assert listing.available_quantity == 15
    assert second.status == "PENDING"


def test_last_approval_rejects_other_pending_requests(session, donor, ngo, listing):
    first = make_request(session, listing, ngo, 50)
    other = make_request(session, listing, ngo, 10)
    donor.approve_request(first)
    assert listing.status == "FULLY_ALLOCATED"
    assert other.status == "REJECTED"
    assert other.reason == "Listing fully allocated"


def test_only_pending_requests_can_be_decided(session, donor, ngo, listing):
    req = make_request(session, listing, ngo, 5)
    req.reject("not needed")
    with pytest.raises(InvalidStatusTransitionError):
        req.approve()
    with pytest.raises(InvalidStatusTransitionError):
        req.cancel()


def test_donor_cannot_approve_someone_elses_listing(session, ngo, listing):
    other = Donor(name="Other", email="other@example.com", password="secret123")
    session.add(other)
    session.flush()
    req = make_request(session, listing, ngo, 5)
    with pytest.raises(AuthorizationError):
        other.approve_request(req)


def test_pickup_transitions(session, donor, ngo, listing):
    allocation = donor.approve_request(make_request(session, listing, ngo, 10))
    pickup = allocation.pickup
    with pytest.raises(InvalidStatusTransitionError):
        pickup.change_status("COLLECTED")          # must be READY first
    pickup.change_status("READY")
    pickup.change_status("COLLECTED")
    assert allocation.status == "COMPLETED"
    assert pickup.collected_at is not None
    with pytest.raises(InvalidStatusTransitionError):
        pickup.change_status("READY")              # cannot go backwards


def test_cancelled_pickup_returns_food_to_listing(session, donor, ngo, listing):
    allocation = donor.approve_request(make_request(session, listing, ngo, 10))
    assert listing.available_quantity == 40
    allocation.pickup.change_status("CANCELLED")
    assert listing.available_quantity == 50


# ---------- NGO ----------
def test_free_capacity_and_can_request(session, donor, ngo, listing):
    assert ngo.can_request()
    assert ngo.free_capacity() == 100
    donor.approve_request(make_request(session, listing, ngo, 30))
    assert ngo.free_capacity() == 70
    ngo.organization.verification_status = "UNVERIFIED"
    assert not ngo.can_request()


def test_admin_verifies_ngo(session, ngo):
    admin = Admin(name="Admin", email="admin@example.com", password="secret123")
    ngo.organization.verification_status = "UNVERIFIED"
    admin.verify_ngo(ngo, "VERIFIED")
    assert ngo.organization.verification_status == "VERIFIED"
    with pytest.raises(ValidationError):
        admin.verify_ngo(ngo, "MAYBE")


# ---------- Notifications (polymorphism) ----------
def test_each_notification_type_builds_its_own_message(session, donor):
    cases = [
        (RequestNotification, {"ngo_name": "Helpers", "quantity": 5, "food_name": "Bread"}, "Helpers requested 5 boxes of Bread."),
        (ApprovalNotification, {"quantity": 5, "food_name": "Bread"}, "Your request for 5 boxes of Bread was approved."),
        (RejectionNotification, {"food_name": "Bread", "reason": "too far"}, "Your request for Bread was rejected (too far)."),
        (ExpiryNotification, {"food_name": "Bread", "hours_left": 2}, "Bread expires in 2 hour(s)."),
    ]
    for cls, data, expected in cases:
        note = cls(donor.user_id, **data)
        session.add(note)
        assert note.message == expected
    session.flush()
    assert {n.type for n in donor.notifications} == {"REQUEST", "APPROVAL", "REJECTION", "EXPIRY"}
