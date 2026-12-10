from sqlalchemy import select, func

from app.models import User


class UserRepository:
    def __init__(self, db):
        self.db = db

    def get_by_id(self, user_id):
        return self.db.get(User, user_id)

    def get_by_email(self, email):
        return self.db.scalar(select(User).where(func.lower(User.email) == email.lower()))

    def add(self, user):
        self.db.add(user)
        self.db.flush()
        return user

    def list_all(self, role=None):
        stmt = select(User).order_by(User.user_id)
        if role:
            stmt = stmt.where(User.role == role)
        return list(self.db.scalars(stmt))
