import enum
from datetime import date, datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, TimestampMixin, enum_column

if TYPE_CHECKING:
    from app.models.survey import Survey


class UserRole(str, enum.Enum):
    CONTRIBUTOR = "contributor"  # takes surveys and earns rewards
    MAKER = "maker"  # a company that creates surveys
    ADMIN = "admin"


class VerificationStatus(str, enum.Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class AlertRuleType(str, enum.Enum):
    RESPONSE_PERCENT = "response_percent"
    BUDGET_BELOW = "budget_below"
    DEADLINE_DAYS = "deadline_days"
    VALID_RESPONSES = "valid_responses"


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True)
    phone: Mapped[str | None] = mapped_column(String(20))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(enum_column(UserRole, "user_role"), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("1"))

    contributor_profile: Mapped["ContributorProfile | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    company: Mapped["Company | None"] = relationship(
        back_populates="user", cascade="all, delete-orphan", passive_deletes=True
    )
    preferences: Mapped["UserPreferences | None"] = relationship(
        cascade="all, delete-orphan", passive_deletes=True
    )


class ContributorProfile(TimestampMixin, Base):
    __tablename__ = "contributor_profiles"
    __table_args__ = (
        # Last line of defence: the wallet can never go below zero.
        CheckConstraint("wallet_balance >= 0", name="wallet_not_negative"),
    )

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    full_name: Mapped[str] = mapped_column(String(120))
    dob: Mapped[date | None] = mapped_column(Date)
    gender: Mapped[str | None] = mapped_column(String(30))
    location: Mapped[str | None] = mapped_column(String(150))
    education: Mapped[str | None] = mapped_column(String(150))
    occupation: Mapped[str | None] = mapped_column(String(150))
    interests: Mapped[list | None] = mapped_column(JSON)  # e.g. ["Technology", "Food"]
    avatar_url: Mapped[str | None] = mapped_column(String(500))
    # Kept equal to the sum of the user's wallet_transactions.
    wallet_balance: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), server_default=text("0")
    )

    user: Mapped[User] = relationship(back_populates="contributor_profile")


class Company(TimestampMixin, Base):
    __tablename__ = "companies"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    company_name: Mapped[str] = mapped_column(String(150))
    industry: Mapped[str | None] = mapped_column(String(100))
    website: Mapped[str | None] = mapped_column(String(255))
    address: Mapped[str | None] = mapped_column(String(300))
    bio: Mapped[str | None] = mapped_column(Text)
    logo_url: Mapped[str | None] = mapped_column(String(500))
    gst_document_url: Mapped[str | None] = mapped_column(String(500))
    verification_status: Mapped[VerificationStatus] = mapped_column(
        enum_column(VerificationStatus, "verification_status"),
        server_default=VerificationStatus.PENDING.value,
    )

    user: Mapped[User] = relationship(back_populates="company")
    surveys: Mapped[list["Survey"]] = relationship(back_populates="company", passive_deletes=True)
    alert_rules: Mapped[list["CompanyAlertRule"]] = relationship(
        cascade="all, delete-orphan", passive_deletes=True
    )


class UserPreferences(TimestampMixin, Base):
    """Settings-screen toggles. JSON so new toggles don't need a migration."""

    __tablename__ = "user_preferences"

    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    notification_prefs: Mapped[dict | None] = mapped_column(JSON)
    privacy_prefs: Mapped[dict | None] = mapped_column(JSON)
    custom_settings: Mapped[list | None] = mapped_column(JSON)


class CompanyAlertRule(CreatedAtMixin, Base):
    __tablename__ = "company_alert_rules"

    id: Mapped[int] = mapped_column(primary_key=True)
    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.user_id", ondelete="CASCADE"), index=True
    )
    rule_type: Mapped[AlertRuleType] = mapped_column(
        enum_column(AlertRuleType, "alert_rule_type")
    )
    threshold: Mapped[Decimal] = mapped_column(Numeric(10, 2))


class PasswordResetToken(CreatedAtMixin, Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    # Only a hash of the emailed code is stored, so a database leak doesn't hand out working codes.
    token_hash: Mapped[str] = mapped_column(String(128), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used_at: Mapped[datetime | None] = mapped_column(DateTime)
    # Wrong codes tried; the code stops working after a few, so it can't be guessed.
    failed_attempts: Mapped[int] = mapped_column(Integer, server_default=text("0"))
