from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.database import Base, get_db
from app.main import app
from app.models import Admin
from app.models.common import utc_now
from app.security import REVOKED_TOKENS
from app.services.auth_service import AuthService


@pytest.fixture()
def db_factory():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False)


@pytest.fixture()
def client(db_factory):
    def override():
        db = db_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    AuthService._failed.clear()
    REVOKED_TOKENS.clear()
    yield TestClient(app)
    app.dependency_overrides.clear()


def iso(delta_hours):
    return (utc_now() + timedelta(hours=delta_hours)).isoformat() + "Z"


def register(client, role, email, **extra):
    body = {"name": email.split("@")[0].capitalize() + " Tester", "email": email, "password": "secret123",
            "role": role, "phone": "0300-1234567", **extra}
    if role == "NGO":
        body.setdefault("address", "G-9 Markaz, Islamabad")
    return client.post("/api/auth/register", json=body)


def login(client, email, password="secret123"):
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": "Bearer " + response.json()["access_token"]}


@pytest.fixture()
def world(client, db_factory):
    """An admin, a donor, a verified NGO near the donor and one far listing."""
    db = db_factory()
    db.add(Admin(name="Admin", email="admin@example.com", password="secret123"))
    db.commit()
    db.close()
    assert register(client, "DONOR", "donor@example.com").status_code == 201
    r = register(client, "NGO", "ngo@example.com", org_name="Helpers", latitude=33.72, longitude=73.04,
                 storage_capacity=100, required_quantity=40)
    assert r.status_code == 201
    admin_h, donor_h, ngo_h = (login(client, e) for e in ("admin@example.com", "donor@example.com", "ngo@example.com"))
    org_id = client.get("/api/organization", headers=ngo_h).json()["org_id"]
    client.patch(f"/api/admin/ngos/{org_id}/verify", json={"decision": "VERIFIED"}, headers=admin_h)
    return {"admin": admin_h, "donor": donor_h, "ngo": ngo_h, "org_id": org_id}


def new_listing(client, headers, qty=50, hours=6, **extra):
    body = {"food_name": "Bread", "category": "Bakery", "quantity": qty, "prepared_at": iso(-1),
            "expires_at": iso(hours), "pickup_address": "F-7 Markaz, Islamabad", "latitude": 33.71, "longitude": 73.05, **extra}
    return client.post("/api/listings", json=body, headers=headers)


def pickup_code(client, ngo_headers, pid):
    """The 4-digit code the NGO shows at the hand-over."""
    pickups = client.get("/api/pickups", headers=ngo_headers).json()
    return next(p["pickup_code"] for p in pickups if p["pickup_id"] == pid)


def collect(client, donor_headers, ngo_headers, pid):
    """READY, then COLLECTED with the NGO's code (what happens at a real hand-over)."""
    assert client.patch(f"/api/pickups/{pid}/status", json={"status": "READY"}, headers=donor_headers).status_code == 200
    code = pickup_code(client, ngo_headers, pid)
    return client.patch(f"/api/pickups/{pid}/status", json={"status": "COLLECTED", "code": code}, headers=donor_headers)


# ---------- basics and authentication ----------
def test_public_impact_needs_no_login(client):
    data = client.get("/api/impact").json()
    assert data["estimated_meals"] == 0 and "participating_ngos" in data


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_registration_validation(client):
    assert register(client, "DONOR", "bad-email").status_code == 422
    assert register(client, "DONOR", "a@example.com", password="short").status_code == 422
    assert register(client, "ADMIN", "b@example.com").status_code == 422     # admins cannot self-register
    assert register(client, "DONOR", "c@example.com").status_code == 201
    duplicate = register(client, "DONOR", "c@example.com")
    assert duplicate.status_code == 409 and duplicate.json()["error"] == "DuplicateError"


def test_wrong_login_gives_one_generic_message_then_locks(client):
    register(client, "DONOR", "d@example.com")
    wrong_pw = client.post("/api/auth/login", json={"email": "d@example.com", "password": "nope-nope"})
    wrong_email = client.post("/api/auth/login", json={"email": "x@example.com", "password": "nope-nope"})
    assert wrong_pw.status_code == wrong_email.status_code == 401
    assert wrong_pw.json()["message"] == wrong_email.json()["message"]
    for _ in range(4):
        client.post("/api/auth/login", json={"email": "d@example.com", "password": "nope-nope"})
    locked = client.post("/api/auth/login", json={"email": "d@example.com", "password": "secret123"})
    assert locked.status_code == 401 and "Too many" in locked.json()["message"]


def test_login_required_and_role_checks(client, world):
    assert client.get("/api/listings").status_code == 401
    assert client.get("/api/admin/users", headers=world["donor"]).status_code == 403
    assert client.post("/api/requests", json={"listing_id": 1, "quantity": 1}, headers=world["donor"]).status_code == 403
    assert new_listing(client, world["ngo"]).status_code == 403


def test_logout_ends_the_session(client, world):
    assert client.get("/api/auth/me", headers=world["donor"]).status_code == 200
    client.post("/api/auth/logout", headers=world["donor"])
    assert client.get("/api/auth/me", headers=world["donor"]).status_code == 401


# ---------- listings ----------
def test_listing_validation_messages(client, world):
    bad = new_listing(client, world["donor"], qty=0)
    assert bad.status_code == 422 and bad.json()["error"] == "ValidationError"
    assert new_listing(client, world["donor"], expires_at=iso(-2)).status_code == 422
    assert client.post("/api/listings", json={"quantity": "abc"}, headers=world["donor"]).status_code == 422


def test_donor_can_edit_and_remove_until_approved(client, world):
    listing = new_listing(client, world["donor"]).json()
    lid = listing["listing_id"]
    assert client.put(f"/api/listings/{lid}", json={"quantity": 70}, headers=world["donor"]).json()["quantity"] == 70
    request = client.post("/api/requests", json={"listing_id": lid, "quantity": 10}, headers=world["ngo"]).json()
    client.patch(f"/api/requests/{request['request_id']}/approve", headers=world["donor"])
    assert client.put(f"/api/listings/{lid}", json={"quantity": 80}, headers=world["donor"]).status_code == 409
    assert client.delete(f"/api/listings/{lid}", headers=world["donor"]).status_code == 409


# ---------- the main flow ----------
def test_unverified_ngo_cannot_request(client, world):
    register(client, "NGO", "new@example.com", storage_capacity=50)
    new_h = login(client, "new@example.com")
    lid = new_listing(client, world["donor"]).json()["listing_id"]
    response = client.post("/api/requests", json={"listing_id": lid, "quantity": 5}, headers=new_h)
    assert response.status_code == 403
    assert client.get("/api/matches", headers=new_h).json() == []


def test_full_donation_flow(client, world):
    donor, ngo = world["donor"], world["ngo"]
    lid = new_listing(client, donor, qty=50).json()["listing_id"]

    matches = client.get("/api/matches", headers=ngo).json()
    assert [m["listing_id"] for m in matches] == [lid] and 0 < matches[0]["match_score"] <= 100

    first = client.post("/api/requests", json={"listing_id": lid, "quantity": 35}, headers=ngo)
    assert first.status_code == 201
    assert client.post("/api/requests", json={"listing_id": lid, "quantity": 5}, headers=ngo).status_code == 409  # duplicate pending
    too_much = client.post("/api/requests", json={"listing_id": lid, "quantity": 60}, headers=ngo)
    assert too_much.status_code == 409 and too_much.json()["error"] == "InsufficientQuantityError"

    assert client.get("/api/notifications", headers=donor).json()["unread"] == 1      # donor was told

    rid = first.json()["request_id"]
    approved = client.patch(f"/api/requests/{rid}/approve", headers=donor).json()
    assert approved["status"] == "APPROVED" and approved["pickup_status"] == "SCHEDULED"
    assert client.get(f"/api/listings/{lid}", headers=donor).json()["available_quantity"] == 15
    note = client.get("/api/notifications", headers=ngo).json()["items"][0]
    assert note["type"] == "APPROVAL"

    pid = approved["pickup_id"]
    assert client.patch(f"/api/pickups/{pid}/status", json={"status": "COLLECTED"}, headers=donor).status_code == 409
    assert collect(client, donor, ngo, pid).status_code == 200

    impact = client.get("/api/dashboard", headers=ngo).json()["impact"]
    assert impact["successful_donations"] == 1 and impact["total_quantity_distributed"] == 35
    assert impact["estimated_meals"] == 35 and impact["participating_ngos"] == 1
    assert client.get("/api/history", headers=donor).json()[0]["quantity"] == 35
    assert client.get("/api/dashboard", headers=donor).json()["role_data"]["role"] == "DONOR"
    assert client.get("/api/dashboard", headers=world["admin"]).json()["role_data"]["role"] == "ADMIN"


def test_reject_cancel_and_ownership(client, world):
    lid = new_listing(client, world["donor"]).json()["listing_id"]
    rid = client.post("/api/requests", json={"listing_id": lid, "quantity": 5}, headers=world["ngo"]).json()["request_id"]
    register(client, "DONOR", "other@example.com")
    other = login(client, "other@example.com")
    assert client.patch(f"/api/requests/{rid}/approve", headers=other).status_code == 403
    rejected = client.patch(f"/api/requests/{rid}/reject", json={"reason": "too far"}, headers=world["donor"])
    assert rejected.json()["status"] == "REJECTED"
    assert client.patch(f"/api/requests/{rid}/approve", headers=world["donor"]).status_code == 409
    assert client.get("/api/notifications", headers=world["ngo"]).json()["items"][0]["type"] == "REJECTION"


def test_last_approval_auto_rejects_the_rest(client, world):
    donor = world["donor"]
    register(client, "NGO", "second@example.com", org_name="Second", latitude=33.72, longitude=73.04,
             storage_capacity=100)
    second = login(client, "second@example.com")
    org2 = client.get("/api/organization", headers=second).json()["org_id"]
    client.patch(f"/api/admin/ngos/{org2}/verify", json={"decision": "VERIFIED"}, headers=world["admin"])
    lid = new_listing(client, donor, qty=40).json()["listing_id"]
    big = client.post("/api/requests", json={"listing_id": lid, "quantity": 40}, headers=world["ngo"]).json()
    small = client.post("/api/requests", json={"listing_id": lid, "quantity": 10}, headers=second).json()
    client.patch(f"/api/requests/{big['request_id']}/approve", headers=donor)
    statuses = {r["request_id"]: r["status"] for r in client.get("/api/requests", headers=donor).json()}
    assert statuses[small["request_id"]] == "REJECTED"
    assert client.get(f"/api/listings/{lid}", headers=donor).json()["status"] == "FULLY_ALLOCATED"


# ---------- matching ----------
def test_far_listings_are_excluded_and_urgent_ones_rank_higher(client, world):
    new_listing(client, world["donor"], food_name="Far food", latitude=31.52, longitude=74.35)   # Lahore
    slow = new_listing(client, world["donor"], food_name="Slow", hours=20).json()["listing_id"]
    urgent = new_listing(client, world["donor"], food_name="Urgent", hours=2).json()["listing_id"]
    ids = [m["listing_id"] for m in client.get("/api/matches", headers=world["ngo"]).json()]
    assert ids == [urgent, slow]
    assert client.get("/api/matches?strategy=urgency", headers=world["ngo"]).json()[0]["listing_id"] == urgent


def test_browse_filters_by_category(client, world):
    new_listing(client, world["donor"], category="Bakery")
    new_listing(client, world["donor"], category="Meals")
    items = client.get("/api/listings?category=Meals", headers=world["ngo"]).json()
    assert len(items) == 1 and items[0]["category"] == "Meals"


# ---------- admin ----------
def test_admin_can_remove_listing_report_and_deactivate(client, world):
    lid = new_listing(client, world["donor"]).json()["listing_id"]
    assert client.post(f"/api/listings/{lid}/report", json={"reason": "looks unsafe"}, headers=world["ngo"]).status_code == 201
    assert client.get("/api/admin/reports", headers=world["admin"]).json()[0]["status"] == "OPEN"
    removed = client.patch(f"/api/admin/listings/{lid}/remove", json={"reason": "unsafe"}, headers=world["admin"])
    assert removed.json()["status"] == "REMOVED"
    assert client.get("/api/admin/reports", headers=world["admin"]).json()[0]["status"] == "REVIEWED"
    assert client.get("/api/notifications", headers=world["donor"]).json()["items"][0]["type"] == "SYSTEM"
    donor_id = client.get("/api/auth/me", headers=world["donor"]).json()["user_id"]
    client.patch(f"/api/admin/users/{donor_id}/deactivate", headers=world["admin"])
    assert client.post("/api/auth/login", json={"email": "donor@example.com", "password": "secret123"}).status_code == 401


# ---------- error handling ----------
def test_unexpected_errors_never_crash_and_hide_details(db_factory, monkeypatch):
    def boom(self, user):
        raise RuntimeError("secret database detail")

    monkeypatch.setattr("app.controllers.dashboard_controller.DashboardService.for_user", boom)

    def override():
        db = db_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    safe_client = TestClient(app, raise_server_exceptions=False)
    db = db_factory()
    db.add(Admin(name="Admin", email="boom@example.com", password="secret123"))
    db.commit()
    db.close()
    token = safe_client.post("/api/auth/login", json={"email": "boom@example.com", "password": "secret123"}).json()["access_token"]
    response = safe_client.get("/api/dashboard", headers={"Authorization": "Bearer " + token})
    app.dependency_overrides.clear()
    assert response.status_code == 500
    assert "secret database detail" not in response.text
    assert safe_client.get("/health").status_code == 200       # the app keeps running


# ---------- profile details and dashboard charts ----------
def test_profile_details_can_be_saved_and_cleared(client, world):
    body = {"bio": "We share bread", "address": "F-7 Markaz", "opening_hours": "9 AM - 5 PM",
            "website": "https://example.com", "image_url": "https://images.unsplash.com/photo-1"}
    saved = client.put("/api/profile", json=body, headers=world["donor"])
    assert saved.status_code == 200 and saved.json()["bio"] == "We share bread"
    me = client.get("/api/auth/me", headers=world["donor"]).json()
    assert me["address"] == "F-7 Markaz" and me["opening_hours"] == "9 AM - 5 PM" and me["website"] == "https://example.com"
    assert client.put("/api/profile", json={"bio": ""}, headers=world["donor"]).json()["bio"] is None


def test_profile_rejects_unsafe_image_and_website(client, world):
    assert client.put("/api/profile", json={"image_url": "javascript:alert(1)"}, headers=world["donor"]).status_code == 422
    assert client.put("/api/profile", json={"website": "example.com"}, headers=world["donor"]).status_code == 422
    assert client.put("/api/profile", json={"bio": "x" * 501}, headers=world["donor"]).status_code == 422


def test_dashboard_charts_for_every_role(client, world):
    donor, ngo, admin = world["donor"], world["ngo"], world["admin"]
    lid = new_listing(client, donor, qty=50).json()["listing_id"]
    rid = client.post("/api/requests", json={"listing_id": lid, "quantity": 35}, headers=ngo).json()["request_id"]
    pid = client.patch(f"/api/requests/{rid}/approve", headers=donor).json()["pickup_id"]
    collect(client, donor, ngo, pid)

    d = client.get("/api/dashboard", headers=donor).json()["role_data"]
    assert d["boxes_donated"] == 35 and d["ngos_helped"] == 1 and d["collection_rate"] == 70
    assert len(d["trend"]["labels"]) == 6 and d["trend"]["series"][1]["name"] == "Collected"
    assert d["trend"]["series"][1]["values"][-1] == 35          # collected this month
    assert d["categories"] == [{"label": "Bakery", "value": 35}]
    assert d["recent_donations"][0]["ngo_name"] == "Helpers"

    n = client.get("/api/dashboard", headers=ngo).json()["role_data"]
    assert n["boxes_received"] == 35 and n["distributions"] == 1 and n["success_rate"] == 100
    assert n["org_name"] == "Helpers" and n["storage_capacity"] == 100
    assert n["trend"]["series"][1]["values"][-1] == 35

    a = client.get("/api/dashboard", headers=admin).json()["role_data"]
    assert a["restaurants"] == 1 and a["verified_ngos"] == 1 and a["boxes_distributed"] == 35
    assert a["top_restaurants"][0]["value"] == 35 and a["top_ngos"][0]["label"] == "Helpers"
    assert a["recent_activities"] and len(a["growth"]["series"]) == 2


def test_new_ngo_dashboard_has_empty_charts_not_errors(client, world):
    data = client.get("/api/dashboard", headers=world["ngo"]).json()["role_data"]
    assert data["boxes_received"] == 0 and data["success_rate"] is None
    assert data["trend"]["series"][0]["values"] == [0] * 6


# ---------- change password ----------
def test_change_password(client, world):
    donor = world["donor"]
    url = "/api/auth/change-password"
    wrong = client.post(url, json={"current_password": "nope12345", "new_password": "brandnew123"}, headers=donor)
    assert wrong.status_code == 422 and "current password" in wrong.json()["message"]
    short = client.post(url, json={"current_password": "secret123", "new_password": "short"}, headers=donor)
    assert short.status_code == 422
    same = client.post(url, json={"current_password": "secret123", "new_password": "secret123"}, headers=donor)
    assert same.status_code == 422
    assert client.post(url, json={"current_password": "secret123", "new_password": "brandnew123"}).status_code == 401

    ok = client.post(url, json={"current_password": "secret123", "new_password": "brandnew123"}, headers=donor)
    assert ok.status_code == 200
    assert client.post("/api/auth/login", json={"email": "donor@example.com", "password": "secret123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "donor@example.com", "password": "brandnew123"}).status_code == 200


# ---------- uploaded profile pictures ----------
PNG_1PX = ("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")


def test_upload_and_remove_profile_pictures(client, world):
    donor = world["donor"]
    saved = client.put("/api/profile/photo/avatar", json={"data": PNG_1PX}, headers=donor)
    assert saved.status_code == 200
    url = saved.json()["avatar_url"]
    assert url.startswith("/api/users/") and url.split("?")[0].endswith("/avatar")
    shown = client.get(url)                                   # pictures are public, no login needed
    assert shown.status_code == 200 and shown.headers["content-type"] == "image/png"
    assert shown.content[:4] == b"\x89PNG"

    cover = client.put("/api/profile/photo/cover", json={"data": PNG_1PX}, headers=donor).json()
    assert cover["image_url"].split("?")[0].endswith("/cover")

    gone = client.delete("/api/profile/photo/avatar", headers=donor)
    assert gone.json()["avatar_url"] is None
    assert client.get(url).status_code == 404


def test_upload_rejects_bad_pictures(client, world):
    donor = world["donor"]
    put = lambda kind, data: client.put(f"/api/profile/photo/{kind}", json={"data": data}, headers=donor)
    assert put("avatar", "data:text/html;base64,PGgxPmhpPC9oMT4=").status_code == 422         # not an image header
    assert put("avatar", "data:image/png;base64,aGVsbG8gd29ybGQ=").status_code == 422          # not really an image
    assert put("avatar", "data:image/png;base64,@@@").status_code == 422                       # not base64
    assert put("banner", PNG_1PX).status_code == 422                                           # unknown kind
    assert client.put("/api/profile/photo/avatar", json={"data": PNG_1PX}).status_code == 401  # login required


# ---------- input checks (phone, email, names, addresses, times ...) ----------
def test_registration_checks_every_field(client):
    def attempt(**changes):
        return register(client, changes.pop("role", "DONOR"), changes.pop("email", "fresh@example.com"), **changes)

    for field, value in [("phone", ""), ("phone", "12345"), ("phone", "0300-0000000"), ("phone", "abc"),
                         ("name", "A"), ("name", "Bob <b>"), ("name", "12345"),
                         ("password", "onlyletters"), ("password", "12345678"), ("password", "Password123"),
                         ("password", "x1" * 40), ("donor_type", "SPACESHIP")]:
        r = attempt(**{field: value})
        assert r.status_code == 422, (field, value, r.text)
        assert r.json()["details"].get("field") == field
    assert attempt(email="x@gail.com").status_code == 422              # typo in the email provider
    assert attempt(email="a b@example.com").status_code == 422
    assert attempt(password="fresh1234x").status_code == 422           # contains the email name
    ok = attempt(phone="+92 300 7654321", donor_type="bakery")
    assert ok.status_code == 201 and ok.json()["phone"] == "0300-7654321" and ok.json()["donor_type"] == "BAKERY"


def test_ngo_registration_checks(client):
    def attempt(email, **changes):
        return register(client, "NGO", email, org_name="Helpers", **changes)

    assert attempt("n1@example.com", address="").status_code == 422
    assert attempt("n2@example.com", address="G-9").status_code == 422
    assert attempt("n3@example.com", latitude=95, longitude=73.0).status_code == 422
    assert attempt("n4@example.com", latitude=33.7).status_code == 422               # latitude without longitude
    assert attempt("n5@example.com", storage_capacity=0).status_code == 422
    assert attempt("n6@example.com", storage_capacity=1000000).status_code == 422
    assert attempt("n7@example.com", category_prefs="Bakery, Stones").status_code == 422
    assert attempt("n8@example.com", registration_no="#!").status_code == 422
    assert attempt("n9@example.com", registration_no="NGO/2020-114", category_prefs="bakery, Meals").status_code == 201
    dup = attempt("n10@example.com", registration_no="ngo/2020-114")
    assert dup.status_code == 409 and dup.json()["details"]["field"] == "registration_no"


def test_listing_input_checks(client, world):
    donor = world["donor"]
    for field, value in [("food_name", "1"), ("food_name", "Bread <script>"), ("category", "Rocks"),
                         ("quantity", 1001), ("pickup_address", "F-7"), ("pickup_address", ""),
                         ("latitude", 120), ("longitude", None), ("prepared_at", iso(3)),
                         ("prepared_at", iso(-80)), ("expires_at", iso(0.1)), ("expires_at", iso(100))]:
        r = new_listing(client, donor, **{field: value})
        assert r.status_code == 422, (field, value, r.text)
    assert new_listing(client, donor, category="meals").json()["category"] == "Meals"


def test_request_and_report_input_checks(client, world):
    lid = new_listing(client, world["donor"], qty=20).json()["listing_id"]
    ask = lambda body: client.post("/api/requests", json=body, headers=world["ngo"])
    assert ask({"listing_id": lid, "quantity": 0}).status_code == 422
    assert ask({"listing_id": lid, "quantity": None}).status_code == 422
    assert ask({"listing_id": lid, "quantity": 5000}).status_code == 422
    assert ask({"listing_id": None, "quantity": 2}).status_code == 422
    report = lambda reason: client.post(f"/api/listings/{lid}/report", json={"reason": reason}, headers=world["ngo"])
    assert report("no").status_code == 422
    assert report("<b>bad</b> food").status_code == 422
    assert report("looks unsafe to eat").status_code == 201
    assert report("looks unsafe to eat").status_code == 409            # the same NGO cannot report it twice


def test_browse_and_admin_filters_are_checked(client, world):
    assert client.get("/api/listings?sort_by=random", headers=world["ngo"]).status_code == 422
    assert client.get("/api/listings?category=Rocks", headers=world["ngo"]).status_code == 422
    assert client.get("/api/listings?sort_by=distance&category=bakery", headers=world["ngo"]).status_code == 200
    assert client.get("/api/admin/users?role=wizard", headers=world["admin"]).status_code == 422
    assert client.get("/api/admin/organizations?status=maybe", headers=world["admin"]).status_code == 422
    assert client.patch(f"/api/admin/ngos/{world['org_id']}/verify", json={"decision": "MAYBE"},
                        headers=world["admin"]).status_code == 422


def test_profile_checks_and_saved_phone_is_kept(client, world):
    donor = world["donor"]
    put = lambda body: client.put("/api/profile", json=body, headers=donor)
    for body in ({"name": "!!"}, {"phone": "12345"}, {"phone": ""}, {"donor_type": "SPACESHIP"},
                 {"address": "F-7"}, {"bio": "<script>x</script>"}, {"website": "https://nodot"}):
        assert put(body).status_code == 422, body
    assert put({"phone": "0300-1234567"}).status_code == 200                      # unchanged number is fine
    assert put({"phone": "+92 321 7654321"}).json()["phone"] == "0321-7654321"
    ngo = world["ngo"]
    org = lambda body: client.put("/api/organization", json=body, headers=ngo)
    assert org({"latitude": 99}).status_code == 422
    assert org({"category_prefs": "Bakery, Stones"}).status_code == 422
    assert org({"storage_capacity": 0}).status_code == 422
    assert org({"category_prefs": "bakery"}).json()["category_prefs"] == "Bakery"


def test_overlong_password_does_not_crash_login(client):
    register(client, "DONOR", "long@example.com")
    r = client.post("/api/auth/login", json={"email": "long@example.com", "password": "a1" * 50})
    assert r.status_code == 401


# ---------- ratings and problem reports after a pickup ----------
def collected_pickup(client, world):
    donor, ngo = world["donor"], world["ngo"]
    lid = new_listing(client, donor, qty=50).json()["listing_id"]
    rid = client.post("/api/requests", json={"listing_id": lid, "quantity": 10}, headers=ngo).json()["request_id"]
    pid = client.patch(f"/api/requests/{rid}/approve", headers=donor).json()["pickup_id"]
    return pid


def finish_pickup(client, world, pid):
    assert collect(client, world["donor"], world["ngo"], pid).status_code == 200


def test_rating_only_after_collection(client, world):
    pid = collected_pickup(client, world)
    early = client.post(f"/api/pickups/{pid}/review", json={"rating": 5}, headers=world["ngo"])
    assert early.status_code == 409
    pickups = client.get("/api/pickups", headers=world["ngo"]).json()
    assert pickups[0]["can_review"] is False


def test_both_sides_rate_each_other_once(client, world):
    pid = collected_pickup(client, world)
    finish_pickup(client, world, pid)
    assert client.get("/api/pickups", headers=world["ngo"]).json()[0]["can_review"] is True

    ngo_review = client.post(f"/api/pickups/{pid}/review", headers=world["ngo"],
                             json={"rating": 5, "comment": "Fresh food and friendly staff"})
    assert ngo_review.status_code == 200 and ngo_review.json()["reported"] is False
    donor_review = client.post(f"/api/pickups/{pid}/review", headers=world["donor"], json={"rating": 4})
    assert donor_review.status_code == 200

    again = client.post(f"/api/pickups/{pid}/review", json={"rating": 1}, headers=world["ngo"])
    assert again.status_code == 409 and again.json()["error"] == "DuplicateError"

    mine = client.get("/api/pickups", headers=world["ngo"]).json()[0]
    assert mine["can_review"] is False and mine["my_review"]["rating"] == 5
    assert mine["other_rating"] == {"average": 5.0, "count": 1}       # the donor, rated 5 by this NGO

    got = client.get("/api/reviews/received", headers=world["donor"]).json()
    assert got["summary"] == {"average": 5.0, "count": 1}
    assert got["reviews"][0]["comment"] == "Fresh food and friendly staff"
    assert "report_reason" not in got["reviews"][0]                       # the other side never sees reports
    assert client.get("/api/notifications", headers=world["donor"]).json()["unread"] >= 1


def test_rating_input_is_checked(client, world):
    pid = collected_pickup(client, world)
    finish_pickup(client, world, pid)
    for body in ({}, {"rating": 0}, {"rating": 6}, {"rating": 3, "comment": "x"},
                 {"rating": 3, "comment": "<b>hi</b> there"}, {"rating": 3, "comment": "y" * 301},
                 {"rating": 2, "report_reason": "bad"}):
        r = client.post(f"/api/pickups/{pid}/review", json=body, headers=world["ngo"])
        assert r.status_code == 422, body
    assert client.post("/api/pickups/9999/review", json={"rating": 3}, headers=world["ngo"]).status_code == 404


def test_only_the_two_sides_can_rate(client, world):
    pid = collected_pickup(client, world)
    finish_pickup(client, world, pid)
    assert register(client, "DONOR", "other@example.com").status_code == 201
    stranger = login(client, "other@example.com")
    assert client.post(f"/api/pickups/{pid}/review", json={"rating": 1}, headers=stranger).status_code == 403
    assert client.post(f"/api/pickups/{pid}/review", json={"rating": 1}, headers=world["admin"]).status_code == 403


def test_problem_report_reaches_the_admin(client, world):
    pid = collected_pickup(client, world)
    finish_pickup(client, world, pid)
    r = client.post(f"/api/pickups/{pid}/review", headers=world["ngo"],
                    json={"rating": 1, "comment": "Not as described", "report_reason": "The food was spoiled on arrival"})
    assert r.status_code == 200 and r.json()["report_status"] == "OPEN"

    reports = client.get("/api/admin/review-reports", headers=world["admin"]).json()
    assert len(reports) == 1 and reports[0]["report_reason"] == "The food was spoiled on arrival"
    assert reports[0]["reviewer_role"] == "NGO" and reports[0]["reviewee_role"] == "DONOR"
    assert client.get("/api/admin/review-reports", headers=world["donor"]).status_code == 403

    done = client.patch(f"/api/admin/review-reports/{reports[0]['review_id']}/review", headers=world["admin"])
    assert done.status_code == 200 and done.json()["report_status"] == "REVIEWED"
    assert client.get("/api/admin/review-reports?status=OPEN", headers=world["admin"]).json() == []
    assert client.patch("/api/admin/review-reports/999/review", headers=world["admin"]).status_code == 404


def test_ratings_show_on_listings_requests_and_users(client, world):
    pid = collected_pickup(client, world)
    finish_pickup(client, world, pid)
    client.post(f"/api/pickups/{pid}/review", json={"rating": 4}, headers=world["ngo"])
    client.post(f"/api/pickups/{pid}/review", json={"rating": 2}, headers=world["donor"])
    listing = client.get("/api/listings", headers=world["ngo"]).json()[0]
    assert listing["donor_rating"] == {"average": 4.0, "count": 1}
    requests = client.get("/api/requests", headers=world["donor"]).json()
    assert requests[0]["ngo"]["rating"] == {"average": 2.0, "count": 1}
    users = client.get("/api/admin/users", headers=world["admin"]).json()
    assert all("rating" in u for u in users)


# ---------- pickup confirmation code ----------
def approved_pickup(client, world, qty=10):
    lid = new_listing(client, world["donor"], qty=50).json()["listing_id"]
    rid = client.post("/api/requests", json={"listing_id": lid, "quantity": qty}, headers=world["ngo"]).json()["request_id"]
    return client.patch(f"/api/requests/{rid}/approve", headers=world["donor"]).json()["pickup_id"]


def test_pickup_code_is_shown_to_the_ngo_only(client, world):
    pid = approved_pickup(client, world)
    mine = client.get("/api/pickups", headers=world["ngo"]).json()[0]
    assert len(mine["pickup_code"]) == 4 and mine["pickup_code"].isdigit()
    theirs = client.get("/api/pickups", headers=world["donor"]).json()[0]
    assert "pickup_code" not in theirs and theirs["needs_code"] is False      # not READY yet
    client.patch(f"/api/pickups/{pid}/status", json={"status": "READY"}, headers=world["donor"])
    assert client.get("/api/pickups", headers=world["donor"]).json()[0]["needs_code"] is True


def test_collecting_needs_the_right_code(client, world):
    pid = approved_pickup(client, world)
    donor, ngo = world["donor"], world["ngo"]
    client.patch(f"/api/pickups/{pid}/status", json={"status": "READY"}, headers=donor)
    code = pickup_code(client, ngo, pid)
    wrong = "0000" if code != "0000" else "1111"
    put = lambda body: client.patch(f"/api/pickups/{pid}/status", json={"status": "COLLECTED", **body}, headers=donor)
    assert put({}).status_code == 422                                   # no code at all
    assert put({"code": "12"}).status_code == 422                       # not 4 digits
    bad = put({"code": wrong})
    assert bad.status_code == 422 and "4 tries left" in bad.json()["message"]
    assert client.get("/api/pickups", headers=donor).json()[0]["status"] == "READY"
    assert put({"code": code}).status_code == 200
    done = client.get("/api/pickups", headers=ngo).json()[0]
    assert done["status"] == "COLLECTED" and done["pickup_code"] is None   # a used code is not shown again


def test_too_many_wrong_codes_issue_a_new_one(client, world):
    pid = approved_pickup(client, world)
    donor, ngo = world["donor"], world["ngo"]
    client.patch(f"/api/pickups/{pid}/status", json={"status": "READY"}, headers=donor)
    first = pickup_code(client, ngo, pid)
    wrong = "0000" if first != "0000" else "1111"
    last = None
    for _ in range(5):
        last = client.patch(f"/api/pickups/{pid}/status", json={"status": "COLLECTED", "code": wrong}, headers=donor)
    assert last.status_code == 422 and "new code" in last.json()["message"]
    assert client.get("/api/notifications", headers=ngo).json()["unread"] >= 1
    # the old code no longer has to be the one in use, the NGO's current code always works
    assert client.patch(f"/api/pickups/{pid}/status", json={"status": "COLLECTED", "code": pickup_code(client, ngo, pid)},
                        headers=donor).status_code == 200


def test_cancelling_a_pickup_needs_no_code(client, world):
    pid = approved_pickup(client, world)
    assert client.patch(f"/api/pickups/{pid}/status", json={"status": "CANCELLED"}, headers=world["donor"]).status_code == 200


# ---------- food safety details ----------
def test_food_safety_fields_and_filters(client, world):
    donor, ngo = world["donor"], world["ngo"]
    made = new_listing(client, donor, food_name="Chicken biryani", category="Meals", halal=True,
                       allergens="nuts, dairy", packaging="Covered trays", needs_refrigeration=True)
    assert made.status_code == 201
    data = made.json()
    assert data["halal"] is True and data["vegetarian"] is False and data["allergens"] == "Nuts, Dairy"
    assert data["packaging"] == "Covered trays" and data["needs_refrigeration"] is True
    new_listing(client, donor, food_name="Vegetable rolls", category="Bakery", vegetarian=True, halal=True)

    names = lambda url: sorted(l["food_name"] for l in client.get(url, headers=ngo).json())
    assert names("/api/listings") == ["Chicken biryani", "Vegetable rolls"]
    assert names("/api/listings?vegetarian=true") == ["Vegetable rolls"]
    assert names("/api/listings?halal=true") == ["Chicken biryani", "Vegetable rolls"]
    assert names("/api/listings?no_refrigeration=true") == ["Vegetable rolls"]
    assert names("/api/listings?avoid_allergens=Nuts") == ["Vegetable rolls"]
    assert names("/api/listings?avoid_allergens=Soy") == ["Chicken biryani", "Vegetable rolls"]
    assert client.get("/api/listings?avoid_allergens=Nu7s", headers=ngo).status_code == 422


def test_food_safety_input_is_checked_and_editable(client, world):
    donor = world["donor"]
    assert new_listing(client, donor, allergens="Nu7s").status_code == 422
    own = new_listing(client, donor, food_name="Mustard chicken", allergens="mustard", ingredients="Chicken, mustard, oil")
    assert own.status_code == 201 and own.json()["allergens"] == "Mustard"
    assert own.json()["ingredients"] == "Chicken, mustard, oil"
    hidden = client.get("/api/listings?avoid_allergens=mustard", headers=world["ngo"]).json()
    assert "Mustard chicken" not in [l["food_name"] for l in hidden]
    assert new_listing(client, donor, ingredients="x" * 301).status_code == 422
    assert new_listing(client, donor, packaging="Bucket").status_code == 422
    assert new_listing(client, donor, halal="maybe").status_code == 422
    lid = new_listing(client, donor, halal=True).json()["listing_id"]
    changed = client.put(f"/api/listings/{lid}", json={"halal": False, "vegetarian": True, "allergens": ""}, headers=donor)
    assert changed.status_code == 200 and changed.json()["halal"] is False and changed.json()["vegetarian"] is True
    assert changed.json()["allergens"] is None


# ---------- repeat a listing ----------
def test_repeat_listing_makes_a_fresh_copy(client, world):
    donor = world["donor"]
    first = new_listing(client, donor, food_name="Naan bread", qty=30, halal=True, allergens="Gluten").json()
    again = client.post(f"/api/listings/{first['listing_id']}/repeat", headers=donor)
    assert again.status_code == 201
    copy = again.json()
    assert copy["listing_id"] != first["listing_id"] and copy["food_name"] == "Naan bread"
    assert copy["quantity"] == 30 and copy["available_quantity"] == 30 and copy["status"] == "AVAILABLE"
    assert copy["halal"] is True and copy["allergens"] == "Gluten" and copy["pickup_address"] == first["pickup_address"]
    assert len(client.get("/api/listings", headers=donor).json()) == 2
    assert client.post("/api/listings/9999/repeat", headers=donor).status_code == 404
    assert register(client, "DONOR", "other@example.com").status_code == 201
    stranger = login(client, "other@example.com")
    assert client.post(f"/api/listings/{first['listing_id']}/repeat", headers=stranger).status_code == 403
    assert client.post(f"/api/listings/{first['listing_id']}/repeat", headers=world["ngo"]).status_code == 403


def test_removed_listing_cannot_be_repeated(client, world):
    donor = world["donor"]
    lid = new_listing(client, donor).json()["listing_id"]
    assert client.delete(f"/api/listings/{lid}", headers=donor).status_code == 200
    assert client.post(f"/api/listings/{lid}/repeat", headers=donor).status_code == 409


# ---------- forgot password (administrator issues a temporary one) ----------
def test_forgot_password_flow(client, world):
    admin = world["admin"]
    asked = lambda email: client.post("/api/auth/forgot-password", json={"email": email})
    known, unknown = asked("donor@example.com"), asked("nobody@example.com")
    assert known.status_code == 200 and unknown.status_code == 200
    assert known.json() == unknown.json()                                   # nothing reveals which emails exist
    assert asked("donor@example.com").status_code == 200                    # asking twice does not pile up requests
    assert asked("admin@example.com").status_code == 200                    # admins cannot use this route
    assert client.post("/api/auth/forgot-password", json={"email": "not-an-email"}).status_code == 422

    items = client.get("/api/admin/password-resets?status=OPEN", headers=admin).json()
    assert len(items) == 1 and items[0]["email"] == "donor@example.com" and items[0]["phone"] == "0300-1234567"
    assert client.get("/api/admin/password-resets", headers=world["donor"]).status_code == 403

    issued = client.post(f"/api/admin/password-resets/{items[0]['request_id']}/issue", headers=admin)
    assert issued.status_code == 200
    temporary = issued.json()["temporary_password"]
    assert len(temporary) >= 8
    assert client.post("/api/auth/login", json={"email": "donor@example.com", "password": "secret123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "donor@example.com", "password": temporary}).status_code == 200
    again = client.post(f"/api/admin/password-resets/{items[0]['request_id']}/issue", headers=admin)
    assert again.status_code == 409                                          # a request is handled once
    assert client.get("/api/admin/password-resets?status=OPEN", headers=admin).json() == []


def test_admin_can_dismiss_a_reset_request(client, world):
    client.post("/api/auth/forgot-password", json={"email": "ngo@example.com"})
    item = client.get("/api/admin/password-resets", headers=world["admin"]).json()[0]
    done = client.patch(f"/api/admin/password-resets/{item['request_id']}/dismiss", headers=world["admin"])
    assert done.status_code == 200 and done.json()["status"] == "DISMISSED"
    assert client.patch("/api/admin/password-resets/999/dismiss", headers=world["admin"]).status_code == 404
    assert client.get("/api/admin/password-resets?status=maybe", headers=world["admin"]).status_code == 422


# ---------- audit log ----------
def test_admin_actions_are_logged(client, world):
    admin = world["admin"]
    client.post("/api/auth/forgot-password", json={"email": "donor@example.com"})
    rid = client.get("/api/admin/password-resets", headers=admin).json()[0]["request_id"]
    client.post(f"/api/admin/password-resets/{rid}/issue", headers=admin)
    log = client.get("/api/admin/audit-log", headers=admin).json()
    actions = [e["action"] for e in log]
    assert "NGO_VERIFIED" in actions and "PASSWORD_RESET" in actions       # verification happened in the fixture
    assert log[0]["actor_name"] == "Admin" and log[0]["created_at"].endswith("Z")
    assert "secret" not in str(log).lower() and "temporary_password" not in str(log)
    assert client.get("/api/admin/audit-log", headers=world["donor"]).status_code == 403