from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/api", tags=["Dashboard"])


@router.get("/dashboard")
def dashboard(user=Depends(get_current_user), db: Session = Depends(get_db)):
    return DashboardService(db).for_user(user)


@router.get("/history")
def history(start: Optional[date] = None, end: Optional[date] = None,
            user=Depends(get_current_user), db: Session = Depends(get_db)):
    return DashboardService(db).history(user, start, end)
