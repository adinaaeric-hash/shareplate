"""Input checks shared by every service.

Each function either returns the cleaned value (trimmed, normalised) or raises
ValidationError with a plain-English message and the name of the field, so the
website can show the message next to the right box.
"""
import math
import re
import unicodedata
from datetime import timedelta, timezone
from decimal import Decimal
from urllib.parse import urlparse

from app.exceptions import ValidationError

# ------------------------------------------------------------------ names shown in messages
LABELS = {
    "name": "Name", "email": "Email address", "phone": "Phone number", "password": "Password",
    "new_password": "New password", "current_password": "Current password", "role": "Role",
    "donor_type": "Donor type", "org_name": "Organization name", "registration_no": "Registration number",
    "address": "Address", "pickup_address": "Pickup address", "latitude": "Latitude", "longitude": "Longitude",
    "storage_capacity": "Storage capacity", "required_quantity": "Required quantity",
    "category_prefs": "Food categories", "category": "Category", "food_name": "Food name",
    "quantity": "Quantity", "prepared_at": "Prepared time", "expires_at": "Expiry time", "reason": "Reason",
    "bio": "About text", "opening_hours": "Opening hours", "website": "Website", "image_url": "Image address",
    "listing_id": "Listing", "sort_by": "Sort order", "status": "Status", "decision": "Decision",
    "rating": "Rating", "comment": "Comment", "report_reason": "Problem description", "pickup_id": "Pickup",
    "code": "Pickup code", "allergens": "Allergens", "avoid_allergens": "Allergens to avoid", "packaging": "Packaging", "ingredients": "Ingredients",
    "halal": "Halal", "vegetarian": "Vegetarian", "needs_refrigeration": "Refrigeration",
}


def label(field):
    return LABELS.get(field) or str(field).replace("_", " ").capitalize()


def fail(message, field=None):
    raise ValidationError(message, {"field": field} if field else {})


# ------------------------------------------------------------------ plain text
_TAG = re.compile(r"<\s*/?\s*[A-Za-z!]")


def _clean_text(value, field, multiline=False):
    """Trim, normalise and reject control characters and HTML-looking text."""
    if not isinstance(value, str):
        fail(f"{label(field)} must be text.", field)
    value = unicodedata.normalize("NFC", value)
    if multiline:
        value = value.replace("\r\n", "\n").replace("\r", "\n")
        value = "\n".join(re.sub(r"[ \t]+", " ", line).strip() for line in value.split("\n"))
        value = re.sub(r"\n{3,}", "\n\n", value).strip()
        bad = any(unicodedata.category(c) == "Cc" and c != "\n" for c in value)
    else:
        value = re.sub(r"\s+", " ", value).strip()
        bad = any(unicodedata.category(c) == "Cc" for c in value)
    if bad:
        fail(f"{label(field)} contains characters that are not allowed.", field)
    if _TAG.search(value):
        fail(f"{label(field)} cannot contain HTML tags.", field)
    return value


def require_text(value, field, max_length, min_length=1, multiline=False):
    if value is None or (isinstance(value, str) and not value.strip()):
        fail(f"{label(field)} is required.", field)
    value = _clean_text(value, field, multiline)
    if not value:
        fail(f"{label(field)} is required.", field)
    if len(value) < min_length:
        fail(f"{label(field)} must be at least {min_length} characters.", field)
    if len(value) > max_length:
        fail(f"{label(field)} must be at most {max_length} characters.", field)
    return value


def optional_text(value, field, max_length, min_length=1, multiline=False):
    """Like require_text, but an empty value clears the field (returns None)."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    return require_text(value, field, max_length, min_length, multiline)


def validate_choice(value, field, choices, required=False):
    """The value must be one of `choices` (case-insensitive). Returns the canonical spelling."""
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            fail(f"{label(field)} is required.", field)
        return None
    if isinstance(value, str):
        for choice in choices:
            if value.strip().lower() == choice.lower():
                return choice
    fail(f"{label(field)} must be one of: {', '.join(choices)}.", field)


# ------------------------------------------------------------------ email
_EMAIL_LOCAL = re.compile(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$")
_DOMAIN_LABEL = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$")
_TYPO_DOMAINS = {
    "gail.com": "gmail.com", "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gmal.com": "gmail.com",
    "gamil.com": "gmail.com", "gmil.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com",
    "gmail.cm": "gmail.com", "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com",
    "hotmail.con": "hotmail.com", "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com",
    "yahoo.con": "yahoo.com", "outlok.com": "outlook.com", "outlook.con": "outlook.com",
}


def validate_email(email, field="email"):
    if not isinstance(email, str) or not email.strip():
        fail("Email address is required.", field)
    email = email.strip().lower()
    nice = "Please enter a valid email address, like name@example.com."
    if len(email) > 254 or email.count("@") != 1 or re.search(r"\s", email):
        fail(nice, field)
    local, domain = email.split("@")
    if (not local or len(local) > 64 or local.startswith(".") or local.endswith(".") or ".." in local
            or not _EMAIL_LOCAL.match(local)):
        fail(nice, field)
    parts = domain.split(".")
    if len(parts) < 2 or not all(_DOMAIN_LABEL.match(p) for p in parts):
        fail(nice, field)
    if not (parts[-1].isalpha() and len(parts[-1]) >= 2):
        fail(nice, field)
    if domain in _TYPO_DOMAINS:
        fail(f"Did you mean {local}@{_TYPO_DOMAINS[domain]}? Please check the spelling of your email.", field)
    return email


# ------------------------------------------------------------------ phone
def validate_phone(value, field="phone", required=True):
    """Pakistani mobile (0300 1234567 / +92 300 1234567), Pakistani landline (051 1234567) or an
    international number (+44 ...). Returns it in one tidy form: 0300-1234567, 0511234567 or +441234567890."""
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            fail("Phone number is required.", field)
        return None
    if not isinstance(value, str):
        fail("Phone number must be text.", field)
    raw = value.strip()
    if not re.fullmatch(r"[+\d\s\-().]+", raw):
        fail("Phone number can only contain digits, spaces and + - ( ).", field)
    if "+" in raw[1:]:
        fail("The + sign can only be at the start of a phone number.", field)
    plus = raw.startswith("+")
    digits = re.sub(r"\D", "", raw)
    if not plus and digits.startswith("00"):          # 0092 300 ... is the same as +92 300 ...
        digits, plus = digits[2:], True
    if len(set(digits)) == 1:
        fail("That phone number does not look real. Please check it.", field)

    national = None
    if plus:
        if digits.startswith("92"):
            national = digits[2:]
        else:
            if not 8 <= len(digits) <= 15 or digits.startswith("0"):
                fail("Please enter a full international number, like +44 20 7946 0958.", field)
            return "+" + digits
    elif digits.startswith("0"):
        national = digits[1:]
    elif digits.startswith("92") and len(digits) == 12:
        national = digits[2:]
    else:
        fail("Phone number must start with 0 (for example 0300 1234567) or with +92.", field)

    if national.startswith("0"):                       # +92 (0)300 ... written with the extra zero
        national = national[1:]
    if not national:
        fail("Please enter the full phone number.", field)
    if national[0] == "3":                             # mobile
        if len(national) != 10:
            fail("A mobile number has 11 digits, like 0300 1234567.", field)
        if national[1] not in "01234":
            fail("Mobile numbers start with 0300 to 0349. Please check the number.", field)
        if len(set(national[3:])) == 1:                # 0300-1111111 and friends are not real lines
            fail("That phone number does not look real. Please check it.", field)
        return f"0{national[:3]}-{national[3:]}"
    if len(national) not in (9, 10) or national[0] == "0":
        fail("Please include the area code for a landline, like 051 1234567, or enter a mobile number like 0300 1234567.", field)
    return "0" + national


# ------------------------------------------------------------------ names, passwords, addresses
def validate_name(value, field="name", max_length=100, min_length=2):
    """A person's or an organisation's name: letters, numbers, spaces and . ' - & , ( ) /"""
    value = require_text(value, field, max_length, min_length)
    if sum(ch.isalpha() for ch in value) < 2:
        fail(f"{label(field)} must contain at least 2 letters.", field)
    if any(not (ch.isalnum() or ch in " .'’&,()-/") for ch in value):
        fail(f"{label(field)} can only contain letters, numbers, spaces and . ' - & , ( ) /", field)
    return value


_COMMON_PASSWORDS = {
    "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword1", "12345678",
    "123456789", "1234567890", "123123123", "11111111", "00000000", "qwerty123", "qwertyui", "qwertyuiop",
    "iloveyou", "iloveyou1", "abc12345", "abcd1234", "admin123", "administrator", "welcome1", "welcome123",
    "letmein1", "letmein123", "monkey123", "dragon123", "football1", "pakistan1", "pakistan123", "shareplate",
    "shareplate1", "shareplate123",
}


def validate_password(value, field="password", email=None, name=None):
    if not isinstance(value, str) or not value:
        fail(f"{label(field)} is required.", field)
    if len(value) < 8:
        fail(f"{label(field)} must be at least 8 characters.", field)
    if len(value.encode("utf-8")) > 72:
        fail(f"{label(field)} is too long (maximum 72 characters).", field)
    if not value.strip():
        fail(f"{label(field)} cannot be only spaces.", field)
    if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
        fail(f"{label(field)} must include at least one letter and one number.", field)
    lowered = value.lower()
    if lowered in _COMMON_PASSWORDS:
        fail("That password is too common. Please choose a harder one.", field)
    if len(set(lowered)) < 3:
        fail("That password is too simple. Please mix more characters.", field)
    if email:
        local = email.strip().lower().split("@")[0]
        if lowered == email.strip().lower() or (len(local) >= 4 and local in lowered):
            fail("Your password should not contain your email address.", field)
    if name:
        squashed = re.sub(r"[^a-z0-9]", "", name.lower())
        if len(squashed) >= 4 and squashed in re.sub(r"[^a-z0-9]", "", lowered):
            fail("Your password should not contain your name.", field)
    return value


def validate_address(value, field="address", required=False, max_length=250, min_length=5):
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            fail(f"{label(field)} is required.", field)
        return None
    value = require_text(value, field, max_length, min_length)
    if not any(ch.isalpha() for ch in value):
        fail(f"{label(field)} must include a street, area or city name.", field)
    return value


def validate_registration_no(value, field="registration_no", required=False):
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            fail("Registration number is required.", field)
        return None
    value = require_text(value, field, 50, 3)
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ./\-]*", value):
        fail("Registration number can only contain letters, numbers, spaces and - / .", field)
    return value


def validate_reason(value, field="reason", required=True, min_length=5):
    if not required:
        return optional_text(value, field, 250, min_length)
    return require_text(value, field, 250, min_length)


# ------------------------------------------------------------------ fixed lists
DONOR_TYPES = ("RESTAURANT", "BAKERY", "CATERER", "EVENT_ORGANIZER", "GROCERY", "HOTEL", "INDIVIDUAL", "OTHER")
CATEGORIES = ("Bakery", "Meals", "Fruits and Vegetables", "Dairy", "Dessert", "Packaged Food", "Other")
SORT_OPTIONS = ("expiry", "distance")
ALLERGENS = ("Nuts", "Dairy", "Gluten", "Eggs", "Soy", "Seafood", "Sesame")
PACKAGING = ("Sealed packs", "Covered trays", "Open containers", "Loose items")


def validate_donor_type(value, field="donor_type", required=False):
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            fail("Donor type is required.", field)
        return None
    if not isinstance(value, str):
        fail("Donor type must be text.", field)
    cleaned = re.sub(r"[\s\-]+", "_", value.strip().upper())
    if cleaned not in DONOR_TYPES:
        fail("Donor type must be one of: " + ", ".join(t.replace("_", " ").title() for t in DONOR_TYPES) + ".", field)
    return cleaned


def validate_category(value, field="category", required=True):
    return validate_choice(value, field, CATEGORIES, required)


def validate_category_list(value, field="category_prefs"):
    """'bakery, Meals' -> 'Bakery, Meals'. Empty clears the field."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if not isinstance(value, str):
        fail("Food categories must be text.", field)
    chosen = []
    for part in value.split(","):
        part = part.strip()
        if not part:
            continue
        category = validate_choice(part, field, CATEGORIES)
        if category not in chosen:
            chosen.append(category)
    return ", ".join(chosen) if chosen else None


MAX_ALLERGENS = 8
_CUSTOM_ALLERGEN = re.compile(r"^[^\W\d_][^\W\d_ '\-]*(?:[ '\-][^\W\d_]+)*$")


def validate_allergens(value, field="allergens"):
    """'nuts, dairy, mustard' -> 'Nuts, Dairy, Mustard'.

    The usual allergens are matched to their standard spelling. Anything else is accepted as the
    person's own allergen (letters only, 2-25 characters). Empty clears the field."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if not isinstance(value, str):
        fail(f"{label(field)} must be text.", field)
    chosen = []
    for part in value.split(","):
        part = re.sub(r"\s+", " ", part.strip())
        if not part:
            continue
        known = next((a for a in ALLERGENS if a.lower() == part.lower()), None)
        if known is None:
            if not 2 <= len(part) <= 25 or not _CUSTOM_ALLERGEN.match(part):
                fail(f"'{part[:25]}' is not a valid allergen. Use letters only (2 to 25 characters).", field)
            known = part[0].upper() + part[1:].lower()
        if known.lower() not in [c.lower() for c in chosen]:
            chosen.append(known)
    if len(chosen) > MAX_ALLERGENS:
        fail(f"Choose at most {MAX_ALLERGENS} allergens.", field)
    text = ", ".join(chosen)
    if len(text) > 100:
        fail("The allergen list is too long. Use shorter names.", field)
    return text or None


def validate_ingredients(value, field="ingredients"):
    """Free text such as 'Rice, chicken, yoghurt, spices'. Empty clears the field."""
    return optional_text(value, field, 300, 2, multiline=True)


def validate_packaging(value, field="packaging"):
    return validate_choice(value, field, PACKAGING)


def validate_flag(value, field):
    """A yes/no box. None means 'not sent'."""
    if value is None:
        return None
    if not isinstance(value, bool):
        fail(f"{label(field)} must be yes or no.", field)
    return value


def validate_pickup_code(value, field="code"):
    """The 4 digits the NGO shows at the hand-over."""
    code = re.sub(r"\s+", "", value) if isinstance(value, str) else ""
    if not code:
        fail("Please enter the 4-digit pickup code.", field)
    if not re.fullmatch(r"\d{4}", code):
        fail("The pickup code is exactly 4 digits.", field)
    return code


# ------------------------------------------------------------------ numbers and places
def bounded_int(value, field, minimum=1, maximum=None, allow_none=True):
    if value is None:
        if allow_none:
            return None
        fail(f"{label(field)} is required.", field)
    if isinstance(value, bool) or not isinstance(value, int):
        fail(f"{label(field)} must be a whole number.", field)
    if value < minimum or (maximum is not None and value > maximum):
        if maximum is None:
            fail(f"{label(field)} must be at least {minimum}.", field)
        fail(f"{label(field)} must be between {minimum} and {maximum}.", field)
    return value


def positive_int(value, field, allow_none=True):
    return bounded_int(value, field, 1, 100000, allow_none)


def _real(value, field):
    if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
        fail(f"{label(field)} must be a number.", field)
    value = float(value)
    if not math.isfinite(value):
        fail(f"{label(field)} must be a real number.", field)
    return value


def check_coordinates(latitude, longitude, require_pair=True):
    lat = None if latitude is None else _real(latitude, "latitude")
    lon = None if longitude is None else _real(longitude, "longitude")
    if lat is not None and not -90 <= lat <= 90:
        fail("Latitude must be between -90 and 90.", "latitude")
    if lon is not None and not -180 <= lon <= 180:
        fail("Longitude must be between -180 and 180.", "longitude")
    if require_pair and (lat is None) != (lon is None):
        fail("Please give both latitude and longitude, or leave both empty.", "latitude" if lat is None else "longitude")


def optional_url(value, field, max_length):
    """An empty value clears the field; otherwise it must be a full http(s) web address."""
    value = optional_text(value, field, max_length)
    if value is None:
        return None
    parsed = urlparse(value)
    host = parsed.hostname or ""
    if (re.search(r"\s", value) or parsed.scheme.lower() not in ("http", "https") or not host):
        fail(f"{label(field)} must start with http:// or https://", field)
    if "." not in host or host.startswith(".") or host.endswith(".") or ".." in host:
        fail(f"{label(field)} does not look like a real web address.", field)
    return value


# ------------------------------------------------------------------ dates and times
def to_naive_utc(value):
    """Convert any datetime to a naive UTC datetime (what the database stores)."""
    if value is None:
        return None
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


MAX_SHELF_HOURS = 72          # food can be listed for at most 3 days after it was prepared
MAX_PREPARED_AGE_HOURS = 48   # ...and it must have been prepared within the last 2 days
MIN_PICKUP_MINUTES = 15       # an NGO needs time to collect it
PREPARED_SKEW_MINUTES = 30    # clocks differ a little between phones and the server


def check_listing_times(prepared_at, expires_at, now, creating=True):
    """Rules about the prepared and expiry times of a food listing (naive UTC datetimes)."""
    if prepared_at > now + timedelta(minutes=PREPARED_SKEW_MINUTES):
        fail("Prepared time cannot be in the future.", "prepared_at")
    if creating and prepared_at < now - timedelta(hours=MAX_PREPARED_AGE_HOURS):
        fail(f"Food prepared more than {MAX_PREPARED_AGE_HOURS} hours ago cannot be shared.", "prepared_at")
    if expires_at <= prepared_at:
        fail("Expiry time must be later than preparation time.", "expires_at")
    if expires_at - prepared_at > timedelta(hours=MAX_SHELF_HOURS):
        fail(f"Food can be listed for at most {MAX_SHELF_HOURS} hours after it was prepared.", "expires_at")
    if creating and expires_at < now + timedelta(minutes=MIN_PICKUP_MINUTES):
        fail(f"Expiry time must be at least {MIN_PICKUP_MINUTES} minutes from now so an NGO can collect the food.", "expires_at")