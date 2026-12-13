from datetime import timedelta

from app.config import MAX_FAILED_LOGINS, LOCKOUT_MINUTES
from app.exceptions import AuthenticationError, DuplicateError, ValidationError
from app.models import Donor, NGO, Organization
from app.models.common import utc_now
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.user_repository import UserRepository
from app.security import create_access_token
from app.validators import (check_coordinates, positive_int, validate_address, validate_category_list,
                            validate_donor_type, validate_email, validate_name, validate_password,
                            validate_phone, validate_registration_no)


class AuthService:
    # email -> [failed attempts, locked until]. Kept in memory (FR-6).
    _failed = {}

    def __init__(self, db):
        self.db = db
        self.users = UserRepository(db)
        self.orgs = OrganizationRepository(db)

    def register(self, data):
        role = (data.get("role") or "").upper()
        if role not in ("DONOR", "NGO"):
            raise ValidationError("Role must be DONOR or NGO.", {"field": "role"})
        # Check everything first, so nothing is saved when any box is wrong.
        name = validate_name(data.get("name"), "name")
        email = validate_email(data.get("email"))
        password = validate_password(data.get("password"), "password", email=email, name=name)
        phone = validate_phone(data.get("phone"))
        if self.users.get_by_email(email) is not None:
            raise DuplicateError("An account with this email already exists.", {"field": "email"})

        if role == "DONOR":
            donor_type = validate_donor_type(data.get("donor_type"))
            user = Donor(name=name, email=email, password=password, phone=phone, donor_type=donor_type)
            self.users.add(user)
        else:
            org_name = validate_name(data.get("org_name") or name, "org_name", max_length=150)
            registration_no = validate_registration_no(data.get("registration_no"))
            address = validate_address(data.get("address"), "address", required=True)
            storage = positive_int(data.get("storage_capacity"), "storage_capacity")
            required = positive_int(data.get("required_quantity"), "required_quantity")
            check_coordinates(data.get("latitude"), data.get("longitude"))
            category_prefs = validate_category_list(data.get("category_prefs"))
            if registration_no and self.orgs.get_by_registration_no(registration_no):
                raise DuplicateError("Another organization already uses this registration number.",
                                     {"field": "registration_no"})
            user = NGO(name=name, email=email, password=password, phone=phone)
            self.users.add(user)
            self.orgs.add(Organization(
                user_id=user.user_id, org_name=org_name, registration_no=registration_no,
                address=address, latitude=data.get("latitude"), longitude=data.get("longitude"),
                storage_capacity=storage, required_quantity=required, category_prefs=category_prefs))
        self.db.commit()
        return user

    def login(self, email, password):
        key = (email or "").strip().lower()
        if len(key) > 254 or len(password or "") > 128:      # nothing that long can be a real login
            raise AuthenticationError("Invalid email or password.")
        now = utc_now()
        state = self._failed.get(key)
        if state and state[1] and state[1] > now:
            raise AuthenticationError(
                f"Too many failed attempts. Try again in {LOCKOUT_MINUTES} minutes.")
        user = self.users.get_by_email(key) if key else None
        if user is None or not user.verify_password(password):
            count = (state[0] if state else 0) + 1
            if count >= MAX_FAILED_LOGINS:
                self._failed[key] = [0, now + timedelta(minutes=LOCKOUT_MINUTES)]
            else:
                self._failed[key] = [count, None]
            # One generic message so nobody can tell which part was wrong (FR-5).
            raise AuthenticationError("Invalid email or password.")
        if not user.is_active:
            raise AuthenticationError("This account has been deactivated.")
        self._failed.pop(key, None)
        return create_access_token(user.user_id, user.role), user

    def change_password(self, user, current_password, new_password):
        """Let a logged-in user choose a new password after proving they know the old one."""
        if not current_password or not user.verify_password(current_password):
            raise ValidationError("Your current password is incorrect.", {"field": "current_password"})
        validate_password(new_password, "new_password", email=user.email, name=user.name)
        if new_password == current_password:
            raise ValidationError("The new password must be different from the current one.", {"field": "new_password"})
        user.set_password(new_password)
        self.db.commit()
