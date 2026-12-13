import base64
import binascii

from app.exceptions import DuplicateError, NotFoundError, ValidationError
from app.models import User
from app.models.common import utc_now
from app.repositories.organization_repository import OrganizationRepository
from app.validators import (check_coordinates, optional_text, optional_url, positive_int, validate_address,
                            validate_category_list, validate_donor_type, validate_name, validate_phone,
                            validate_registration_no)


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
        # Check every field before changing anything, so a wrong value never saves half the form.
        changes = {}
        if data.get("name") is not None:
            changes["name"] = validate_name(data["name"], "name")
        if data.get("phone") is not None:
            # a number that is already saved is left alone (older accounts may use another layout)
            same = isinstance(data["phone"], str) and data["phone"].strip() == (user.phone or "")
            changes["phone"] = user.phone if same else validate_phone(data["phone"])
        if data.get("donor_type") is not None and user.role == "DONOR":
            changes["donor_type"] = validate_donor_type(data["donor_type"], required=True)
        # Optional profile details: sending an empty string clears the field.
        if data.get("address") is not None:
            changes["address"] = validate_address(data["address"], "address")
        for field, limit in (("bio", 500), ("opening_hours", 100)):
            if data.get(field) is not None:
                changes[field] = optional_text(data[field], field, limit, multiline=(field == "bio"))
        for field, limit in (("website", 150), ("image_url", 300)):
            if data.get(field) is not None:
                changes[field] = optional_url(data[field], field, limit)
        for field, value in changes.items():
            setattr(user, field, value)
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
        changes = {}
        if data.get("org_name") is not None:
            changes["org_name"] = validate_name(data["org_name"], "org_name", max_length=150)
        if data.get("registration_no") is not None:
            registration_no = validate_registration_no(data["registration_no"], required=True)
            if OrganizationRepository(self.db).get_by_registration_no(registration_no, exclude_org_id=org.org_id):
                raise DuplicateError("Another organization already uses this registration number.",
                                     {"field": "registration_no"})
            changes["registration_no"] = registration_no
        if data.get("address") is not None:
            changes["address"] = validate_address(data["address"], "address", required=True)
        if data.get("category_prefs") is not None:
            changes["category_prefs"] = validate_category_list(data["category_prefs"])
        for field in ("storage_capacity", "required_quantity"):
            if data.get(field) is not None:
                changes[field] = positive_int(data[field], field)
        # the saved point and the new one must still make a pair
        latitude = data["latitude"] if data.get("latitude") is not None else org.latitude
        longitude = data["longitude"] if data.get("longitude") is not None else org.longitude
        check_coordinates(latitude, longitude)
        if data.get("latitude") is not None:
            changes["latitude"] = data["latitude"]
        if data.get("longitude") is not None:
            changes["longitude"] = data["longitude"]
        for field, value in changes.items():
            setattr(org, field, value)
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
        if len(payload) > MAX_PHOTO_BYTES * 4 // 3 + 16:         # too big even before it is decoded
            raise ValidationError("The picture is too large (maximum 1.5 MB).", {"field": "data"})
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
