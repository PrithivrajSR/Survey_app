import enum

from sqlalchemy import Boolean, ForeignKey, Index, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, TimestampMixin, enum_column


class NotificationType(str, enum.Enum):
    SURVEY = "survey"
    REWARD = "reward"
    DEADLINE = "deadline"
    VERIFICATION = "verification"
    COMPLETION = "completion"
    ADMIN = "admin"


class TicketStatus(str, enum.Enum):
    PENDING = "pending"
    RESOLVED = "resolved"


class Notification(CreatedAtMixin, Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_user_id_is_read", "user_id", "is_read"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    type: Mapped[NotificationType] = mapped_column(
        enum_column(NotificationType, "notification_type")
    )
    title: Mapped[str] = mapped_column(String(150))
    message: Mapped[str] = mapped_column(Text)
    is_read: Mapped[bool] = mapped_column(Boolean, server_default=text("0"))


class SupportTicket(TimestampMixin, Base):
    """Shown in the app as TKT-<id>."""

    __tablename__ = "support_tickets"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    topic: Mapped[str] = mapped_column(String(60))
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[TicketStatus] = mapped_column(
        enum_column(TicketStatus, "ticket_status"),
        server_default=TicketStatus.PENDING.value,
    )


class AlertFiring(CreatedAtMixin, Base):
    """Records that a company alert rule has fired for a survey, so it only fires once."""

    __tablename__ = "alert_firings"
    __table_args__ = (UniqueConstraint("rule_id", "survey_id", name="uq_alert_firings_rule_survey"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    rule_id: Mapped[int] = mapped_column(ForeignKey("company_alert_rules.id", ondelete="CASCADE"))
    survey_id: Mapped[int] = mapped_column(ForeignKey("surveys.id", ondelete="CASCADE"), index=True)
