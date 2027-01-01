from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.modules.notifications.models import NotificationLog
from app.modules.users.models import User


def create_notification(
    db: Session,
    user_id: str,
    title: str,
    message: str,
    notification_type: str,
    action_url: str | None = None,
    metadata_json: dict | None = None,
) -> NotificationLog:
    notification = NotificationLog(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        action_url=action_url,
        metadata_json=metadata_json or {},
        sent_at=datetime.now(timezone.utc),
    )
    db.add(notification)
    db.flush()
    return notification


def list_notifications(db: Session, user: User) -> list[NotificationLog]:
    return (
        db.query(NotificationLog)
        .filter(NotificationLog.user_id == user.id)
        .order_by(NotificationLog.created_at.desc())
        .all()
    )


def mark_all_read(db: Session, user: User) -> None:
    db.query(NotificationLog).filter(
        NotificationLog.user_id == user.id, NotificationLog.is_read.is_(False)
    ).update({'is_read': True}, synchronize_session=False)
    db.commit()


def mark_one_read(
    db: Session, user: User, notification_id: str
) -> NotificationLog:
    notification = (
        db.query(NotificationLog)
        .filter(
            NotificationLog.id == notification_id,
            NotificationLog.user_id == user.id,
        )
        .first()
    )
    if not notification:
        raise ValueError('Notification not found')
    notification.is_read = True
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification
