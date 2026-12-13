import enum
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, CreatedAtMixin, TimestampMixin, enum_column


class TransactionType(str, enum.Enum):
    SURVEY_REWARD = "survey_reward"
    BONUS = "bonus"
    WITHDRAWAL = "withdrawal"
    VOUCHER = "voucher"
    REFUND = "refund"


class WithdrawalStatus(str, enum.Enum):
    REQUESTED = "requested"
    PAID = "paid"
    FAILED = "failed"


class WalletTransaction(CreatedAtMixin, Base):
    """The money ledger. Rows are only ever added, never edited or deleted.

    amount > 0 is money in (rewards, bonuses, refunds);
    amount < 0 is money out (withdrawals, vouchers).
    """

    __tablename__ = "wallet_transactions"
    __table_args__ = (
        Index("ix_wallet_transactions_user_id_created_at", "user_id", "created_at"),
        Index("ix_wallet_transactions_reference", "reference_type", "reference_id"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("contributor_profiles.user_id", ondelete="CASCADE")
    )
    type: Mapped[TransactionType] = mapped_column(
        enum_column(TransactionType, "transaction_type")
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    # What caused it, e.g. ("response", 42) or ("withdrawal", 7).
    reference_type: Mapped[str | None] = mapped_column(String(30))
    reference_id: Mapped[int | None] = mapped_column(Integer)
    description: Mapped[str] = mapped_column(String(255))


class Withdrawal(TimestampMixin, Base):
    __tablename__ = "withdrawals"
    __table_args__ = (CheckConstraint("amount > 0", name="amount_positive"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("contributor_profiles.user_id", ondelete="CASCADE"), index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    upi_id: Mapped[str] = mapped_column(String(100))
    status: Mapped[WithdrawalStatus] = mapped_column(
        enum_column(WithdrawalStatus, "withdrawal_status"),
        server_default=WithdrawalStatus.REQUESTED.value,
        index=True,
    )
    processed_at: Mapped[datetime | None] = mapped_column(DateTime)


class Voucher(CreatedAtMixin, Base):
    __tablename__ = "vouchers"
    __table_args__ = (CheckConstraint("cost > 0", name="cost_positive"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    cost: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    icon: Mapped[str | None] = mapped_column(String(16))
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("1"))


class VoucherRedemption(CreatedAtMixin, Base):
    __tablename__ = "voucher_redemptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("contributor_profiles.user_id", ondelete="CASCADE"), index=True
    )
    voucher_id: Mapped[int] = mapped_column(ForeignKey("vouchers.id"), index=True)
    code: Mapped[str | None] = mapped_column(String(100))  # placeholder until real vouchers
