"""Creating in-app notifications. Any feature can call notify().

    from app.services.notifications import notify
    notify(db, user_id, NotificationType.REWARD, "Reward Credited", "₹20 added to your wallet.")

It only adds the row; the caller's transaction commits it together with the rest
of the change, so a notification never appears for something that was rolled back.
"""

from sqlalchemy.orm import Session

from app.models import Notification, NotificationType


def notify(db: Session, user_id: int, type: NotificationType, title: str, message: str) -> Notification:
    notification = Notification(user_id=user_id, type=type, title=title, message=message)
    db.add(notification)
    return notification
