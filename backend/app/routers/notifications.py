"""Phase 6 (agent: account-extras): notification list and read state."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select, update

from app.deps import DB, CurrentUser
from app.models import Notification, UserRole
from app.schemas.account import NotificationOut, ReadAllResult, UnreadCount
from app.services.alerts import check_deadline_alerts

router = APIRouter(tags=["notifications"])


def _refresh_company_alerts(user, db) -> None:
    """Deadline alert rules are time-based, so check them whenever a company looks."""
    if user.role == UserRole.MAKER:
        check_deadline_alerts(db, user.id)
        db.commit()


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    user: CurrentUser,
    db: DB,
    unread_only: bool = False,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[Notification]:
    _refresh_company_alerts(user, db)
    query = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        query = query.where(Notification.is_read.is_(False))
    query = query.order_by(Notification.created_at.desc(), Notification.id.desc()).limit(limit)
    return list(db.scalars(query))


@router.get("/notifications/unread-count", response_model=UnreadCount)
def unread_count(user: CurrentUser, db: DB) -> UnreadCount:
    _refresh_company_alerts(user, db)
    count = db.scalar(
        select(func.count()).where(Notification.user_id == user.id, Notification.is_read.is_(False))
    )
    return UnreadCount(count=count or 0)


@router.post("/notifications/read-all", response_model=ReadAllResult)
def mark_all_read(user: CurrentUser, db: DB) -> ReadAllResult:
    result = db.execute(
        update(Notification)
        .where(Notification.user_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()
    return ReadAllResult(message="All notifications marked as read.", updated=result.rowcount or 0)


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
def mark_read(notification_id: int, user: CurrentUser, db: DB) -> Notification:
    notification = db.get(Notification, notification_id)
    if notification is None or notification.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found.")
    if not notification.is_read:
        notification.is_read = True
        db.commit()
        db.refresh(notification)
    return notification
