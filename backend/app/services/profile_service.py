from app.exceptions import ValidationError
from app.repositories.organization_repository import OrganizationRepository
from app.validators import require_text, positive_int, check_coordinates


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
