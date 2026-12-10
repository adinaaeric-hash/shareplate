from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.serializers import notification_to_dict
from app.services.listing_service import ListingService
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("")
def list_notifications(user=Depends(get_current_user), db: Session = Depends(get_db)):
    # The frontend polls this every 15 seconds (FR-48), so it also does the time-based checks.
    ListingService(db).expire_overdue()
    service = NotificationService(db)
    service.send_expiry_reminders()
    return {"unread": service.unread_count(user),
            "items": [notification_to_dict(n) for n in service.list_for(user)]}


@router.patch("/{notification_id}/read")
def mark_read(notification_id: int, user=Depends(get_current_user), db: Session = Depends(get_db)):
    return notification_to_dict(NotificationService(db).mark_read(user, notification_id))
