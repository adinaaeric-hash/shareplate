import re
from datetime import datetime, timezone

from app.exceptions import ValidationError

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def validate_email(email):
    if not email or not EMAIL_PATTERN.match(email.strip()):
        raise ValidationError("Please enter a valid email address.", {"field": "email"})
    return email.strip().lower()


def require_text(value, field, max_length):
    if value is None or not str(value).strip():
        raise ValidationError(f"{field} is required.", {"field": field})
    value = str(value).strip()
    if len(value) > max_length:
        raise ValidationError(f"{field} must be at most {max_length} characters.", {"field": field})
    return value


def positive_int(value, field, allow_none=True):
    if value is None:
        if allow_none:
            return None
        raise ValidationError(f"{field} is required.", {"field": field})
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ValidationError(f"{field} must be a positive whole number.", {"field": field})
    return value


def to_naive_utc(value):
    """Convert any datetime to a naive UTC datetime (what the database stores)."""
    if value is None:
        return None
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def check_coordinates(latitude, longitude):
    if latitude is not None and not -90 <= latitude <= 90:
        raise ValidationError("Latitude must be between -90 and 90.", {"field": "latitude"})
    if longitude is not None and not -180 <= longitude <= 180:
        raise ValidationError("Longitude must be between -180 and 180.", {"field": "longitude"})


def optional_text(value, field, max_length):
    """Like require_text, but an empty value clears the field (returns None)."""
    if value is None or not str(value).strip():
        return None
    value = str(value).strip()
    if len(value) > max_length:
        raise ValidationError(f"{field} must be at most {max_length} characters.", {"field": field})
    return value


def optional_url(value, field, max_length):
    """An empty value clears the field; otherwise it must be an http(s) address."""
    value = optional_text(value, field, max_length)
    if value is not None and not re.match(r"^https?://[^\s]+$", value, re.IGNORECASE):
        raise ValidationError(f"{field} must start with http:// or https://", {"field": field})
    return value
