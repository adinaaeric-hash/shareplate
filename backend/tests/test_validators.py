"""Tests for the shared input checks (no database needed)."""
from datetime import datetime, timedelta

import pytest

from app.exceptions import ValidationError
from app import validators as v

NOW = datetime(2026, 12, 11, 12, 0, 0)


def bad(func, *args, field=None, **kwargs):
    with pytest.raises(ValidationError) as caught:
        func(*args, **kwargs)
    if field:
        assert caught.value.details.get("field") == field
    return caught.value.message


# ---------------------------------------------------------------- phone
@pytest.mark.parametrize("given,expected", [
    ("0300 1234567", "0300-1234567"),
    ("0300-1234567", "0300-1234567"),
    ("03001234567", "0300-1234567"),
    ("+92 300 1234567", "0300-1234567"),
    ("+923001234567", "0300-1234567"),
    ("0092 321 7654321", "0321-7654321"),
    ("923451234567", "0345-1234567"),
    ("+92 (0)300 1234567", "0300-1234567"),
    ("051-1234567", "0511234567"),
    ("(042) 35761234", "04235761234"),
    ("+44 20 7946 0958", "+442079460958"),
    ("  0301-2223334 ", "0301-2223334"),
])
def test_phone_accepts_and_tidies(given, expected):
    assert v.validate_phone(given) == expected


@pytest.mark.parametrize("given", [
    "abc", "0300-123", "0300 12345678", "0350 1234567", "0399 1234567", "1234567890", "300 1234567",
    "00000000000", "03000000000", "+92 300 12345", "030012345 67 89", "0300+1234567", "051 123",
    "+0 123456789", "12", "+44 123", "0300-12345a7",
])
def test_phone_rejects_bad_numbers(given):
    bad(v.validate_phone, given, field="phone")


def test_phone_required_or_optional():
    assert bad(v.validate_phone, "") == "Phone number is required."
    assert bad(v.validate_phone, None, field="phone")
    assert v.validate_phone("", required=False) is None
    assert v.validate_phone(None, required=False) is None
    bad(v.validate_phone, 3001234567, field="phone")          # a number, not text


# ---------------------------------------------------------------- email
@pytest.mark.parametrize("given", ["a@b.co", "Name.Last+tag@Example.COM", "donor@shareplate.test", "x_y@sub.domain.org"])
def test_email_accepts(given):
    assert v.validate_email(given) == given.strip().lower()


@pytest.mark.parametrize("given", [
    "", "plain", "a@b", "a@@b.com", "@b.com", "a@.com", "a@b..com", "a b@c.com", ".a@b.com", "a.@b.com",
    "a..b@c.com", "a@b.c", "a@-b.com", "a@b-.com", "a@b.123", "x" * 70 + "@b.com", "a@" + "b" * 250 + ".com",
])
def test_email_rejects(given):
    bad(v.validate_email, given, field="email")


def test_email_typo_gets_a_hint():
    assert "gmail.com" in bad(v.validate_email, "donorshareplate@gail.com")
    assert "hotmail.com" in bad(v.validate_email, "x@hotmial.com")


# ---------------------------------------------------------------- names
@pytest.mark.parametrize("given", ["Aiman Farooq", "Kabul Bakery", "O'Brien & Sons", "7 Spice Kitchen", "Café Zoé", "Al-Khidmat (Rawalpindi)"])
def test_name_accepts(given):
    assert v.validate_name(given)


@pytest.mark.parametrize("given", ["", " ", "A", "12345", "a" * 101, "Bob <b>", "Bob\x00", "Ali@home", "Ali_Khan", "!!"])
def test_name_rejects(given):
    bad(v.validate_name, given, field="name")


def test_name_is_tidied():
    assert v.validate_name("  Aiman    Farooq ") == "Aiman Farooq"


# ---------------------------------------------------------------- passwords
def test_password_accepts_reasonable():
    assert v.validate_password("Donor@12345")
    assert v.validate_password("blue-Train-77")


@pytest.mark.parametrize("given,part", [
    ("", "required"), ("short1", "at least 8"), ("onlyletters", "letter and one number"),
    ("123456789", "letter and one number"), ("Password123", "too common"), ("aaaaaaa1", "too simple"),
    ("        ", "only spaces"), ("a1" * 40, "too long"),
])
def test_password_rejects(given, part):
    assert part in bad(v.validate_password, given, field="password")


def test_password_cannot_contain_email_or_name():
    assert "email" in bad(v.validate_password, "aimanfarooq99", email="aimanfarooq@gmail.com")
    assert "name" in bad(v.validate_password, "KabulBakery2024", name="Kabul Bakery")


# ---------------------------------------------------------------- text, address, registration
def test_require_and_optional_text():
    assert v.require_text("  hi   there ", "bio", 20) == "hi there"
    assert "required" in bad(v.require_text, "  ", "reason", 20)
    assert "at least 5" in bad(v.require_text, "abc", "reason", 20, min_length=5)
    assert "at most 5" in bad(v.require_text, "abcdefg", "reason", 5)
    assert "HTML" in bad(v.require_text, "hello <script>alert(1)</script>", "bio", 100)
    assert v.require_text("I <3 bread", "bio", 100)
    assert v.optional_text("", "bio", 10) is None
    assert v.optional_text(None, "bio", 10) is None
    assert v.require_text("line one\n\n\n\nline two", "bio", 100, multiline=True) == "line one\n\nline two"
    bad(v.require_text, 42, "bio", 10)


def test_address_rules():
    assert v.validate_address("F-7 Markaz, Islamabad") == "F-7 Markaz, Islamabad"
    assert v.validate_address("", required=False) is None
    bad(v.validate_address, "F-7", field="address")                      # too short
    bad(v.validate_address, "12345 67890", field="address")              # no letters
    bad(v.validate_address, "", required=True, field="address")
    bad(v.validate_address, "x" * 251, field="address")
    assert "Pickup address" in bad(v.validate_address, "F-7", "pickup_address", field="pickup_address")


def test_registration_number():
    assert v.validate_registration_no("NGO/2020-114") == "NGO/2020-114"
    assert v.validate_registration_no("") is None
    bad(v.validate_registration_no, "ab", field="registration_no")
    bad(v.validate_registration_no, "NGO#114", field="registration_no")


def test_reasons():
    assert v.validate_reason("looks unsafe") == "looks unsafe"
    bad(v.validate_reason, "no", field="reason")
    assert v.validate_reason("", required=False) is None
    bad(v.validate_reason, "x" * 251, field="reason")


# ---------------------------------------------------------------- lists
def test_donor_type():
    assert v.validate_donor_type("bakery") == "BAKERY"
    assert v.validate_donor_type("Event organizer") == "EVENT_ORGANIZER"
    assert v.validate_donor_type("") is None
    bad(v.validate_donor_type, "spaceship", field="donor_type")
    bad(v.validate_donor_type, "", required=True, field="donor_type")


def test_categories():
    assert v.validate_category("fruits and vegetables") == "Fruits and Vegetables"
    bad(v.validate_category, "Rocks", field="category")
    bad(v.validate_category, "", field="category")
    assert v.validate_category_list("bakery , Meals,bakery") == "Bakery, Meals"
    assert v.validate_category_list("") is None
    assert v.validate_category_list(" , ") is None
    bad(v.validate_category_list, "Bakery, Stones", field="category_prefs")
    assert v.validate_choice("DISTANCE", "sort_by", v.SORT_OPTIONS) == "distance"
    bad(v.validate_choice, "random", "sort_by", v.SORT_OPTIONS, field="sort_by")


# ---------------------------------------------------------------- numbers
def test_bounded_int():
    assert v.bounded_int(5, "quantity", 1, 1000) == 5
    assert v.bounded_int(None, "quantity") is None
    bad(v.bounded_int, None, "quantity", allow_none=False, field="quantity")
    bad(v.bounded_int, 0, "quantity", 1, 1000, field="quantity")
    bad(v.bounded_int, 1001, "quantity", 1, 1000, field="quantity")
    bad(v.bounded_int, True, "quantity", field="quantity")
    bad(v.bounded_int, 2.5, "quantity", field="quantity")
    bad(v.bounded_int, "5", "quantity", field="quantity")
    bad(v.positive_int, 100001, "storage_capacity", field="storage_capacity")


def test_coordinates():
    v.check_coordinates(33.7, 73.0)
    v.check_coordinates(None, None)
    v.check_coordinates(33.7, None, require_pair=False)
    bad(v.check_coordinates, 33.7, None, field="longitude")
    bad(v.check_coordinates, None, 73.0, field="latitude")
    bad(v.check_coordinates, 91, 10, field="latitude")
    bad(v.check_coordinates, 10, -181, field="longitude")
    bad(v.check_coordinates, float("nan"), 10, field="latitude")
    bad(v.check_coordinates, float("inf"), 10, field="latitude")
    bad(v.check_coordinates, "33.7", 73.0, field="latitude")


def test_website_and_picture_addresses():
    assert v.optional_url("https://example.com/a?b=1", "website", 150)
    assert v.optional_url("", "website", 150) is None
    for given in ("example.com", "javascript:alert(1)", "ftp://example.com", "https://", "http://localhost",
                  "https://exa mple.com", "https://example..com", "x" * 200):
        bad(v.optional_url, given, "website", 150, field="website")


# ---------------------------------------------------------------- listing times
def times(prep_h, exp_h, **kw):
    return v.check_listing_times(NOW + timedelta(hours=prep_h), NOW + timedelta(hours=exp_h), NOW, **kw)


def test_listing_times_ok():
    times(-1, 6)
    times(0, 3)
    times(-47, 20)


@pytest.mark.parametrize("prep,exp,field", [
    (2, 8, "prepared_at"),          # prepared in the future
    (-60, 3, "prepared_at"),        # prepared too long ago
    (-1, -2, "expires_at"),         # expires before it was prepared
    (-1, 0.1, "expires_at"),        # less than 15 minutes left
    (-1, 80, "expires_at"),         # shelf life too long
])
def test_listing_times_rejects(prep, exp, field):
    bad(times, prep, exp, field=field)


def test_editing_keeps_old_listings_valid():
    times(-60, 3, creating=False)          # old prepared time and short window are fine when only editing
    times(-1, 0.1, creating=False)
    bad(times, 2, 8, creating=False, field="prepared_at")


# ---------------------------------------------------------------- food safety and pickup code
def test_allergens_are_normalised_and_checked():
    assert v.validate_allergens("nuts, DAIRY, nuts") == "Nuts, Dairy"
    assert v.validate_allergens("") is None and v.validate_allergens(None) is None
    assert v.validate_allergens("mustard, NUTS,  peanut   butter") == "Mustard, Nuts, Peanut butter"
    bad(v.validate_allergens, "Nu7s", field="allergens")
    bad(v.validate_allergens, "<script>", field="allergens")
    bad(v.validate_allergens, "x", field="allergens")
    bad(v.validate_allergens, "A" * 26, field="allergens")
    bad(v.validate_allergens, ",".join(["Aa" + chr(98 + i) * 2 for i in range(9)]), field="allergens")
    bad(v.validate_allergens, 5, field="allergens")


def test_packaging_and_flags():
    assert v.validate_packaging("sealed packs") == "Sealed packs"
    assert v.validate_packaging(None) is None
    bad(v.validate_packaging, "Bucket", field="packaging")
    assert v.validate_flag(True, "halal") is True and v.validate_flag(False, "halal") is False
    assert v.validate_flag(None, "halal") is None
    for wrong in ("yes", 1, "true"):
        bad(v.validate_flag, wrong, "halal", field="halal")


@pytest.mark.parametrize("given", [None, "", "   ", "123", "12345", "abcd", "12a4", 1234])
def test_pickup_code_must_be_four_digits(given):
    bad(v.validate_pickup_code, given, field="code")


def test_pickup_code_ignores_spaces():
    assert v.validate_pickup_code(" 12 34 ") == "1234"
    assert v.validate_pickup_code("0007") == "0007"


def test_ingredients_are_optional_text():
    assert v.validate_ingredients("  Rice, chicken,  spices ") == "Rice, chicken, spices"
    assert v.validate_ingredients("") is None and v.validate_ingredients(None) is None
    bad(v.validate_ingredients, "x" * 301, field="ingredients")
    bad(v.validate_ingredients, "a", field="ingredients")