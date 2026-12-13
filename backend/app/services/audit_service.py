from sqlalchemy import select

from app.models import AuditLog


class AuditService:
    """Writes one line per administrator action. Adds to the open transaction; the caller commits."""

    def __init__(self, db):
        self.db = db

    def log(self, actor, action, target=None, detail=None):
        self.db.add(AuditLog(actor_id=actor.user_id, actor_name=actor.name, action=action,
                             target=(target or "")[:200] or None, detail=(detail or "")[:300] or None))

    def recent(self, limit=300):
        return list(self.db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc(),
                                                              AuditLog.log_id.desc()).limit(limit)))
