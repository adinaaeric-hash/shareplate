from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, get_token
from app.schemas import ChangePasswordIn, ForgotPasswordIn, RegisterIn, LoginIn
from app.security import revoke_token
from app.serializers import user_to_dict
from app.services.auth_service import AuthService
from app.services.password_reset_service import PasswordResetService

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    user = AuthService(db).register(body.model_dump())
    return user_to_dict(user)


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    token, user = AuthService(db).login(body.email, body.password)
    return {"access_token": token, "token_type": "bearer", "user": user_to_dict(user)}


@router.post("/logout")
def logout(token: str = Depends(get_token), user=Depends(get_current_user)):
    revoke_token(token)
    return {"message": "You have been logged out."}


@router.get("/me")
def me(user=Depends(get_current_user)):
    return user_to_dict(user)


@router.post("/change-password")
def change_password(body: ChangePasswordIn, user=Depends(get_current_user), db: Session = Depends(get_db)):
    AuthService(db).change_password(user, body.current_password, body.new_password)
    return {"message": "Your password was changed."}


@router.post("/forgot-password")
def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    """Always answers the same way, whether or not the email has an account."""
    PasswordResetService(db).request(body.email)
    return {"message": "If that email has an account, the administrator has been asked to help. "
                       "You will be given a temporary password."}
