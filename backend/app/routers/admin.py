"""Admin: processing withdrawal requests.

Contributors' withdrawals start as `requested` (BACKEND_PLAN.md decision 4: no automatic
payouts). An admin pays them by hand (e.g. a UPI transfer), then marks them here:
- paid:   the money has been sent. The contributor is notified.
- failed: it couldn't be sent (e.g. a wrong UPI ID). The amount is refunded to their wallet
          (a `refund` ledger row) and they are notified with the reason.

Create an admin account with:  python -m scripts.create_admin
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.deps import DB, AdminUser
from app.models import (
    ContributorProfile,
    NotificationType,
    TransactionType,
    User,
    Withdrawal,
    WithdrawalStatus,
)
from app.schemas.common import APIModel, Money, UTCDateTime, utcnow
from app.services import wallet
from app.services.notifications import notify

router = APIRouter(tags=["admin"])


class AdminWithdrawalOut(APIModel):
    id: int
    contributor_id: int
    contributor_name: str
    contributor_email: str
    amount: Money
    upi_id: str
    status: WithdrawalStatus
    created_at: UTCDateTime
    processed_at: UTCDateTime | None


class FailWithdrawalRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=300)


def _out(withdrawal: Withdrawal, name: str, email: str) -> AdminWithdrawalOut:
    return AdminWithdrawalOut(
        id=withdrawal.id,
        contributor_id=withdrawal.user_id,
        contributor_name=name,
        contributor_email=email,
        amount=withdrawal.amount,
        upi_id=withdrawal.upi_id,
        status=withdrawal.status,
        created_at=withdrawal.created_at,
        processed_at=withdrawal.processed_at,
    )


def _get_requested(db, withdrawal_id: int) -> Withdrawal:
    withdrawal = db.scalar(select(Withdrawal).where(Withdrawal.id == withdrawal_id).with_for_update())
    if withdrawal is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Withdrawal not found.")
    if withdrawal.status != WithdrawalStatus.REQUESTED:
        raise HTTPException(status.HTTP_409_CONFLICT, f"This withdrawal is already {withdrawal.status.value}.")
    return withdrawal


def _with_person(db, withdrawal: Withdrawal) -> AdminWithdrawalOut:
    profile = db.get(ContributorProfile, withdrawal.user_id)
    user = db.get(User, withdrawal.user_id)
    return _out(withdrawal, profile.full_name, user.email)


@router.get("/admin/withdrawals", response_model=list[AdminWithdrawalOut])
def list_withdrawals(
    user: AdminUser,
    db: DB,
    status_filter: Annotated[WithdrawalStatus | None, Query(alias="status")] = None,
) -> list[AdminWithdrawalOut]:
    """Oldest requests first, so they're paid in order."""
    query = (
        select(Withdrawal, ContributorProfile.full_name, User.email)
        .join(ContributorProfile, ContributorProfile.user_id == Withdrawal.user_id)
        .join(User, User.id == Withdrawal.user_id)
        .order_by(Withdrawal.created_at.asc(), Withdrawal.id.asc())
    )
    if status_filter is not None:
        query = query.where(Withdrawal.status == status_filter)
    return [_out(w, name, email) for w, name, email in db.execute(query).all()]


@router.post("/admin/withdrawals/{withdrawal_id}/paid", response_model=AdminWithdrawalOut)
def mark_paid(withdrawal_id: int, user: AdminUser, db: DB) -> AdminWithdrawalOut:
    withdrawal = _get_requested(db, withdrawal_id)
    withdrawal.status = WithdrawalStatus.PAID
    withdrawal.processed_at = utcnow()
    notify(db, withdrawal.user_id, NotificationType.REWARD, "Withdrawal Sent",
           f"₹{withdrawal.amount:,.2f}".replace(".00", "") + f" has been sent to {withdrawal.upi_id}.")
    db.commit()
    return _with_person(db, withdrawal)


@router.post("/admin/withdrawals/{withdrawal_id}/failed", response_model=AdminWithdrawalOut)
def mark_failed(withdrawal_id: int, body: FailWithdrawalRequest, user: AdminUser, db: DB) -> AdminWithdrawalOut:
    withdrawal = _get_requested(db, withdrawal_id)
    withdrawal.status = WithdrawalStatus.FAILED
    withdrawal.processed_at = utcnow()
    amount_text = f"₹{withdrawal.amount:,.2f}".replace(".00", "")
    # Give the money back, in the same transaction.
    wallet.credit(db, withdrawal.user_id, withdrawal.amount, TransactionType.REFUND,
                  f"Refund: withdrawal to {withdrawal.upi_id} failed", ("withdrawal", withdrawal.id))
    reason = (body.reason or "").strip()
    notify(db, withdrawal.user_id, NotificationType.REWARD, "Withdrawal Failed",
           f"We couldn't send {amount_text} to {withdrawal.upi_id}"
           + (f" ({reason})" if reason else "") + ". The amount is back in your wallet.")
    db.commit()
    return _with_person(db, withdrawal)
