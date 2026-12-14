"""Creating in-app notifications. Any feature can call notify().

    from app.services.notifications import notify
    notify(db, user_id, NotificationType.REWARD, "Reward Credited", "₹20 added to your wallet.")
    notify(db, company_id, NotificationType.SURVEY, "New Response", "...", setting="newResponses")

notify() respects the person's notification settings:
- Contributors: the "Push notifications" switch ("New surveys, rewards, and alerts", key `push`)
  turns all their in-app notifications on or off. `email` and `sms` are only stored until
  email/SMS sending exists (phase 7).
- Companies: pass `setting=` with the Settings-screen key the notification belongs to
  (e.g. "newResponses", "responseTarget"); it is skipped if that switch is off.

It only adds the row; the caller's transaction commits it together with the rest
of the change, so a notification never appears for something that was rolled back.
"""

from sqlalchemy.orm import Session

from app.models import Notification, NotificationType, User, UserPreferences, UserRole

# Defaults match the switches in SettingsScreen (company) and UserSettingsScreen (contributor).
COMPANY_NOTIFICATION_DEFAULTS = {
    "surveyApproval": True,
    "responseTarget": True,
    "lowBudget": True,
    "deadlineReminder": True,
    "newResponses": False,
    "aiReport": True,
    "paymentAlert": True,
    "verificationAlert": True,
}
CONTRIBUTOR_NOTIFICATION_DEFAULTS = {"push": True, "email": False, "sms": True}


def wants_notification(db: Session, user_id: int, setting: str | None = None) -> bool:
    user = db.get(User, user_id)
    if user is None:
        return False
    if user.role == UserRole.CONTRIBUTOR:
        key, defaults = "push", CONTRIBUTOR_NOTIFICATION_DEFAULTS
    elif user.role == UserRole.MAKER and setting is not None:
        key, defaults = setting, COMPANY_NOTIFICATION_DEFAULTS
    else:
        return True
    prefs = db.get(UserPreferences, user_id)
    stored = (prefs.notification_prefs if prefs else None) or {}
    return bool(stored.get(key, defaults.get(key, True)))


def notify(
    db: Session,
    user_id: int,
    type: NotificationType,
    title: str,
    message: str,
    setting: str | None = None,
) -> Notification | None:
    """Adds a notification, unless the person has switched this kind off. Returns None if skipped."""
    if not wants_notification(db, user_id, setting):
        return None
    notification = Notification(user_id=user_id, type=type, title=title, message=message)
    db.add(notification)
    return notification
