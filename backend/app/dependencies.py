from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import get_db
from app.exceptions import AuthenticationError, AuthorizationError
from app.repositories.user_repository import UserRepository
from app.security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def get_token(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    if credentials is None:
        raise AuthenticationError("Please log in first.")
    return credentials.credentials


def get_current_user(token: str = Depends(get_token), db: Session = Depends(get_db)):
    payload = decode_access_token(token)
    user = UserRepository(db).get_by_id(int(payload["sub"]))
    if user is None or not user.is_active:
        raise AuthenticationError("Your account is not active. Please log in again.")
    return user


def require_role(*roles):
    """Role-based access (FR-8): refuse with 403 if the user's role is not allowed."""
    def checker(user=Depends(get_current_user)):
        if user.role not in roles:
            raise AuthorizationError("You do not have access to this feature.")
        return user
    return checker
