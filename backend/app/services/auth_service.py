from datetime import timedelta

from app.config import MAX_FAILED_LOGINS, LOCKOUT_MINUTES
from app.exceptions import AuthenticationError, DuplicateError, ValidationError
from app.models import Donor, NGO, Organization
from app.models.common import utc_now
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.user_repository import UserRepository
from app.security import create_access_token
from app.validators import validate_email, require_text, positive_int, check_coordinates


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
        name = require_text(data.get("name"), "name", 100)
        email = validate_email(data.get("email"))
        password = data.get("password")
        if not password or len(password) < 8:
            raise ValidationError("Password must be at least 8 characters.", {"field": "password"})
        if self.users.get_by_email(email) is not None:
            raise DuplicateError("An account with this email already exists.", {"field": "email"})

        phone = (data.get("phone") or None)
        if role == "DONOR":
            user = Donor(name=name, email=email, password=password, phone=phone,
                         donor_type=data.get("donor_type"))
            self.users.add(user)
        else:
            org_name = require_text(data.get("org_name") or name, "org_name", 150)
            storage = positive_int(data.get("storage_capacity"), "storage_capacity")
            required = positive_int(data.get("required_quantity"), "required_quantity")
            check_coordinates(data.get("latitude"), data.get("longitude"))
            user = NGO(name=name, email=email, password=password, phone=phone)
            self.users.add(user)
            self.orgs.add(Organization(
                user_id=user.user_id, org_name=org_name, registration_no=data.get("registration_no"),
                address=data.get("address"), latitude=data.get("latitude"), longitude=data.get("longitude"),
                storage_capacity=storage, required_quantity=required, category_prefs=data.get("category_prefs")))
        self.db.commit()
        return user

    def login(self, email, password):
        key = (email or "").strip().lower()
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
        if not new_password or len(new_password) < 8:
            raise ValidationError("The new password must be at least 8 characters.", {"field": "new_password"})
        if new_password == current_password:
            raise ValidationError("The new password must be different from the current one.", {"field": "new_password"})
        user.set_password(new_password)
        self.db.commit()
