import base64
import binascii

from app.exceptions import NotFoundError, ValidationError
from app.models import User
from app.models.common import utc_now
from app.repositories.organization_repository import OrganizationRepository
from app.validators import require_text, positive_int, check_coordinates, optional_text, optional_url


MAX_PHOTO_BYTES = 1_500_000
PHOTO_KINDS = ("avatar", "cover")


def detect_image_type(raw):
    """The real type of the file, judged from its first bytes (never trust the name or header)."""
    if raw[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    return None


class ProfileService:
    def __init__(self, db):
        self.db = db

    def update_profile(self, user, data):
        if data.get("name") is not None:
            user.name = require_text(data["name"], "name", 100)
        if data.get("phone") is not None:
            user.phone = require_text(data["phone"], "phone", 20)
        if data.get("donor_type") is not None and user.role == "DONOR":
            user.donor_type = require_text(data["donor_type"], "donor_type", 30)
        # Optional profile details: sending an empty string clears the field.
        for field, limit in (("address", 250), ("bio", 500), ("opening_hours", 100)):
            if data.get(field) is not None:
                setattr(user, field, optional_text(data[field], field, limit))
        for field, limit in (("website", 150), ("image_url", 300)):
            if data.get(field) is not None:
                setattr(user, field, optional_url(data[field], field, limit))
        self.db.commit()
        return user

    def get_organization(self, ngo):
        org = ngo.organization
        if org is None:
            raise ValidationError("This NGO has no organization profile yet.")
        return org

    def update_organization(self, ngo, data):
        org = ngo.organization
        if org is None:
            raise ValidationError("This NGO has no organization profile yet.")
        if data.get("org_name") is not None:
            org.org_name = require_text(data["org_name"], "org_name", 150)
        for field, limit in (("registration_no", 50), ("address", 250), ("category_prefs", 200)):
            if data.get(field) is not None:
                setattr(org, field, require_text(data[field], field, limit))
        for field in ("storage_capacity", "required_quantity"):
            if data.get(field) is not None:
                setattr(org, field, positive_int(data[field], field))
        check_coordinates(data.get("latitude"), data.get("longitude"))
        if data.get("latitude") is not None:
            org.latitude = data["latitude"]
        if data.get("longitude") is not None:
            org.longitude = data["longitude"]
        self.db.commit()
        return org

    # ---------- uploaded pictures ----------
    @staticmethod
    def _check_kind(kind):
        if kind not in PHOTO_KINDS:
            raise ValidationError("Picture type must be avatar or cover.", {"field": "kind"})

    def set_photo(self, user, kind, data_url):
        """Save a picture the user uploaded (the browser sends it already resized, as a data: URL)."""
        self._check_kind(kind)
        header, _, payload = (data_url or "").partition(",")
        if not header.startswith("data:image/") or ";base64" not in header or not payload:
            raise ValidationError("Please choose an image file.", {"field": "data"})
        try:
            raw = base64.b64decode(payload, validate=True)
        except (binascii.Error, ValueError):
            raise ValidationError("That image could not be read.", {"field": "data"})
        if len(raw) > MAX_PHOTO_BYTES:
            raise ValidationError("The picture is too large (maximum 1.5 MB).", {"field": "data"})
        if detect_image_type(raw) is None:
            raise ValidationError("Only JPEG, PNG or WebP pictures are allowed.", {"field": "data"})
        url = f"/api/users/{user.user_id}/{kind}?v={int(utc_now().timestamp())}"
        if kind == "avatar":
            user.avatar_image, user.avatar_url = raw, url
        else:
            user.cover_image, user.image_url = raw, url
        self.db.commit()
        return user

    def remove_photo(self, user, kind):
        self._check_kind(kind)
        if kind == "avatar":
            user.avatar_image, user.avatar_url = None, None
        else:
            user.cover_image, user.image_url = None, None
        self.db.commit()
        return user

    def get_photo(self, user_id, kind):
        """(bytes, content type) of an uploaded picture. Profile pictures are public."""
        self._check_kind(kind)
        user = self.db.get(User, user_id)
        raw = None if user is None else (user.avatar_image if kind == "avatar" else user.cover_image)
        if not raw:
            raise NotFoundError("No picture found.")
        return raw, detect_image_type(raw) or "application/octet-stream"
