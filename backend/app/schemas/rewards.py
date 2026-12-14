"""Schemas for phase 5: reviewing responses, the wallet, withdrawals and vouchers."""

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.models import QuestionType, ResponseStatus, TransactionType, WithdrawalStatus
from app.schemas.common import APIModel, Money, UTCDateTime


# ---------- company side ----------

class CompanyResponseItem(APIModel):
    id: int
    survey_id: int
    survey_title: str
    contributor_id: int
    contributor_name: str
    status: ResponseStatus
    started_at: UTCDateTime | None = None
    submitted_at: UTCDateTime | None = None
    reviewed_at: UTCDateTime | None = None
    review_feedback: str | None = None
    reward_amount: Money


class AnswerOut(APIModel):
    question_id: int
    position: int
    type: QuestionType
    question: str
    answer: str  # readable value: option texts joined, the rating, or the text


class CompanyResponseDetail(CompanyResponseItem):
    answers: list[AnswerOut]


class ReviewRequest(BaseModel):
    feedback: str | None = Field(default=None, max_length=2000)


class RejectRequest(BaseModel):
    feedback: str = Field(max_length=2000)


# ---------- contributor side ----------

class MyResponseItem(APIModel):
    id: int
    survey_id: int
    survey_title: str
    status: ResponseStatus
    submitted_at: UTCDateTime | None = None
    reviewed_at: UTCDateTime | None = None
    reward_amount: Money
    reward_status: Literal["credited", "pending", "not_eligible"]
    review_feedback: str | None = None


class TransactionOut(APIModel):
    id: int
    type: TransactionType
    amount: Money
    description: str
    reference_type: str | None = None
    reference_id: int | None = None
    created_at: UTCDateTime


class MyWithdrawalOut(APIModel):
    id: int
    amount: Money
    upi_id: str
    status: WithdrawalStatus  # requested -> paid, or failed (refunded)
    created_at: UTCDateTime
    processed_at: UTCDateTime | None


class WalletOut(APIModel):
    balance: Money
    total_earned: Money
    surveys_rewarded: int
    transactions: list[TransactionOut]
    withdrawals: list[MyWithdrawalOut] = []  # newest first


class WithdrawRequest(BaseModel):
    amount: Decimal = Field(max_digits=10, decimal_places=2)
    upi_id: str = Field(max_length=100)


class WithdrawalOut(APIModel):
    id: int
    amount: Money
    upi_id: str
    status: WithdrawalStatus
    created_at: UTCDateTime
    balance: Money  # wallet balance after the withdrawal


class VoucherOut(APIModel):
    id: int
    name: str
    cost: Money
    icon: str | None = None


class RedemptionOut(APIModel):
    id: int
    voucher_id: int
    voucher_name: str
    cost: Money
    code: str | None
    created_at: UTCDateTime
    balance: Money  # wallet balance after the redemption
