import uuid
from datetime import datetime, timedelta, timezone

from jose import jwt, JWTError

from app.config import SECRET_KEY, ACCESS_TOKEN_MINUTES
from app.exceptions import AuthenticationError

ALGORITHM = "HS256"
REVOKED_TOKENS = set()   # ids of tokens that were logged out (FR-7)


def create_access_token(user_id, role):
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_MINUTES)
    payload = {"sub": str(user_id), "role": role, "jti": uuid.uuid4().hex, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise AuthenticationError("Your session has expired. Please log in again.")
    if payload.get("jti") in REVOKED_TOKENS:
        raise AuthenticationError("You have logged out. Please log in again.")
    return payload


def revoke_token(token):
    payload = decode_access_token(token)
    REVOKED_TOKENS.add(payload["jti"])
