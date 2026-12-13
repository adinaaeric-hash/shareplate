import secrets

from sqlalchemy import select

from app.exceptions import NotFoundError, InvalidStatusTransitionError, ValidationError
from app.models import PasswordResetRequest
from app.models.common import utc_now
from app.repositories.user_repository import UserRepository
from app.services.audit_service import AuditService
from app.validators import fail, validate_email, validate_password

LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz"     # no look-alikes such as l, I, O
DIGITS = "23456789"


def make_temporary_password(length=10):
    """A random password with letters and digits that passes the normal password rules."""
    while True:
        chars = [secrets.choice(LETTERS), secrets.choice(DIGITS)]
        chars += [secrets.choice(LETTERS + DIGITS) for _ in range(length - 2)]
        secrets.SystemRandom().shuffle(chars)
        password = "".join(chars)
        try:
            validate_password(password, "password")
            return password
        except ValidationError:
            continue


class PasswordResetService:
    """Forgot password, the simple way: the user asks, an administrator issues a temporary password."""

    def __init__(self, db):
        self.db = db
        self.users = UserRepository(db)
        self.audit = AuditService(db)

    def request(self, email):
        """Always looks the same from outside, so nobody can find out which emails have an account."""
        email = validate_email(email)
        user = self.users.get_by_email(email)
        if user is None or user.role == "ADMIN" or not user.is_active:
            return
        already = self.db.scalars(select(PasswordResetRequest).where(
            PasswordResetRequest.user_id == user.user_id, PasswordResetRequest.status == PasswordResetRequest.OPEN)).first()
        if already is None:
            self.db.add(PasswordResetRequest(user_id=user.user_id))
            self.db.commit()

    def list(self, status=None):
        stmt = select(PasswordResetRequest).order_by(PasswordResetRequest.created_at.desc(),
                                                     PasswordResetRequest.request_id.desc())
        if status:
            stmt = stmt.where(PasswordResetRequest.status == status)
        return list(self.db.scalars(stmt))

    def _open(self, request_id):
        item = self.db.get(PasswordResetRequest, request_id)
        if item is None:
            raise NotFoundError("Reset request not found.")
        if item.status != PasswordResetRequest.OPEN:
            raise InvalidStatusTransitionError("This request was already handled.")
        return item

    def issue(self, admin, request_id):
        item = self._open(request_id)
        user = item.user
        if not user.is_active:
            fail("This account is deactivated. Re-activate it before issuing a password.", "request_id")
        temporary = make_temporary_password()
        user.set_password(temporary)
        item.status, item.handled_at, item.handled_by = PasswordResetRequest.DONE, utc_now(), admin.user_id
        self.audit.log(admin, "PASSWORD_RESET", f"{user.name} ({user.email})", "Temporary password issued")
        self.db.commit()
        return item, temporary

    def dismiss(self, admin, request_id):
        item = self._open(request_id)
        item.status, item.handled_at, item.handled_by = PasswordResetRequest.DISMISSED, utc_now(), admin.user_id
        self.audit.log(admin, "PASSWORD_RESET_DISMISSED", f"{item.user.name} ({item.user.email})")
        self.db.commit()
        return item
