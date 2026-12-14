"""Phase 5 (agent: rewards): my responses, wallet, withdrawals, vouchers."""

import re
import secrets
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select

from app.deps import DB, ContributorUser
from app.services.participation import AUTO_FLAG_PREFIX
from app.models import (
    NotificationType,
    Response,
    ResponseStatus,
    Survey,
    TransactionType,
    Voucher,
    VoucherRedemption,
    WalletTransaction,
    Withdrawal,
)
from app.schemas.rewards import (
    MyWithdrawalOut,
    MyResponseItem,
    RedemptionOut,
    TransactionOut,
    VoucherOut,
    WalletOut,
    WithdrawalOut,
    WithdrawRequest,
)
from app.services import wallet
from app.services.notifications import notify

router = APIRouter(tags=["rewards"])

MIN_WITHDRAWAL = Decimal("100")
UPI_PATTERN = re.compile(r"^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$")


def _reward_status(response_status: ResponseStatus) -> str:
    if response_status == ResponseStatus.APPROVED:
        return "credited"
    if response_status == ResponseStatus.REJECTED:
        return "not_eligible"
    return "pending"


@router.get("/my/responses", response_model=list[MyResponseItem])
def my_responses(user: ContributorUser, db: DB, status: ResponseStatus | None = None) -> list[MyResponseItem]:
    """Everything the contributor has submitted (in-progress surveys are left out)."""
    query = (
        select(Response, Survey)
        .join(Survey, Survey.id == Response.survey_id)
        .where(Response.contributor_id == user.id, Response.status != ResponseStatus.IN_PROGRESS)
        .order_by(Response.submitted_at.desc(), Response.id.desc())
    )
    if status is not None:
        query = query.where(Response.status == status)
    return [
        MyResponseItem(
            id=response.id,
            survey_id=survey.id,
            survey_title=survey.title,
            status=response.status,
            submitted_at=response.submitted_at,
            reviewed_at=response.reviewed_at,
            reward_amount=survey.reward_per_response or Decimal("0"),
            reward_status=_reward_status(response.status),
            review_feedback=_visible_feedback(response.review_feedback),
        )
        for response, survey in db.execute(query).all()
    ]


@router.get("/my/wallet", response_model=WalletOut)
def my_wallet(
    user: ContributorUser, db: DB, limit: Annotated[int | None, Query(ge=1, le=500)] = None
) -> WalletOut:
    earned_types = (TransactionType.SURVEY_REWARD, TransactionType.BONUS)
    total_earned = db.scalar(
        select(func.coalesce(func.sum(WalletTransaction.amount), 0)).where(
            WalletTransaction.user_id == user.id,
            WalletTransaction.type.in_(earned_types),
            WalletTransaction.amount > 0,
        )
    )
    surveys_rewarded = db.scalar(
        select(func.count(WalletTransaction.id)).where(
            WalletTransaction.user_id == user.id,
            WalletTransaction.type == TransactionType.SURVEY_REWARD,
        )
    )
    query = (
        select(WalletTransaction)
        .where(WalletTransaction.user_id == user.id)
        .order_by(WalletTransaction.created_at.desc(), WalletTransaction.id.desc())
    )
    if limit:
        query = query.limit(limit)
    return WalletOut(
        balance=user.contributor_profile.wallet_balance or Decimal("0"),
        total_earned=Decimal(total_earned or 0),
        surveys_rewarded=surveys_rewarded or 0,
        transactions=[TransactionOut.model_validate(t) for t in db.scalars(query).all()],
        withdrawals=[
            MyWithdrawalOut.model_validate(w)
            for w in db.scalars(
                select(Withdrawal).where(Withdrawal.user_id == user.id)
                .order_by(Withdrawal.created_at.desc(), Withdrawal.id.desc()).limit(20)
            )
        ],
    )


@router.post("/my/wallet/withdraw", response_model=WithdrawalOut, status_code=status.HTTP_201_CREATED)
def withdraw(body: WithdrawRequest, user: ContributorUser, db: DB) -> WithdrawalOut:
    """Records a withdrawal request (paid manually for now) and takes the money out of the wallet."""
    amount = body.amount
    upi_id = body.upi_id.strip()
    if amount < MIN_WITHDRAWAL:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The minimum withdrawal is ₹100.")
    if not UPI_PATTERN.match(upi_id):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please enter a valid UPI ID, like name@bank.")

    profile = wallet.lock_wallet(db, user.id)
    if profile.wallet_balance < amount:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You don't have enough balance for this withdrawal.")
    withdrawal = Withdrawal(user_id=user.id, amount=amount, upi_id=upi_id)
    db.add(withdrawal)
    db.flush()
    wallet.debit(db, user.id, amount, TransactionType.WITHDRAWAL, f"Withdrawal to UPI {upi_id}",
                 ("withdrawal", withdrawal.id))
    db.commit()
    db.refresh(withdrawal)
    return WithdrawalOut(
        id=withdrawal.id,
        amount=withdrawal.amount,
        upi_id=withdrawal.upi_id,
        status=withdrawal.status,
        created_at=withdrawal.created_at,
        balance=profile.wallet_balance,
    )


@router.get("/vouchers", response_model=list[VoucherOut])
def list_vouchers(user: ContributorUser, db: DB) -> list[Voucher]:
    return db.scalars(select(Voucher).where(Voucher.is_active.is_(True)).order_by(Voucher.cost, Voucher.id)).all()


@router.post("/vouchers/{voucher_id}/redeem", response_model=RedemptionOut, status_code=status.HTTP_201_CREATED)
def redeem_voucher(voucher_id: int, user: ContributorUser, db: DB) -> RedemptionOut:
    voucher = db.scalar(select(Voucher).where(Voucher.id == voucher_id, Voucher.is_active.is_(True)))
    if voucher is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Voucher not found.")

    profile = wallet.lock_wallet(db, user.id)
    if profile.wallet_balance < voucher.cost:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You don't have enough balance to redeem this voucher.")
    # Placeholder code until real vouchers are connected.
    redemption = VoucherRedemption(
        user_id=user.id, voucher_id=voucher.id, code=f"BLOOM-{secrets.token_hex(5).upper()}"
    )
    db.add(redemption)
    db.flush()
    wallet.debit(db, user.id, voucher.cost, TransactionType.VOUCHER, f"Redeemed {voucher.name}",
                 ("voucher_redemption", redemption.id))
    notify(db, user.id, NotificationType.REWARD, "Voucher Redeemed",
           f"Your {voucher.name} code is {redemption.code}.")
    db.commit()
    db.refresh(redemption)
    return RedemptionOut(
        id=redemption.id,
        voucher_id=voucher.id,
        voucher_name=voucher.name,
        cost=voucher.cost,
        code=redemption.code,
        created_at=redemption.created_at,
        balance=profile.wallet_balance,
    )


def _visible_feedback(feedback: str | None) -> str | None:
    """Hide automatic-flag reasons from the contributor."""
    if feedback and feedback.startswith(AUTO_FLAG_PREFIX):
        return None
    return feedback
