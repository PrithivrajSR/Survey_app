"""Schemas for the maker's survey endpoints (phase 3)."""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.models import QuestionType, SurveyStatus
from app.schemas.common import APIModel, Money, UTCDateTime


# ---------- requests ----------

class OptionIn(BaseModel):
    text: str = Field("", max_length=300)


class QuestionIn(BaseModel):
    type: QuestionType
    text: str = ""
    is_required: bool = True
    options: list[OptionIn] = []


class SurveyIn(BaseModel):
    """Body for creating or replacing a draft. Only the title is required."""

    title: str = Field(max_length=200)
    description: str | None = None
    category_id: int | None = None
    reward_per_response: Decimal | None = Field(None, max_digits=10, decimal_places=2)
    target_responses: int | None = None
    estimated_minutes: int | None = None
    ends_at: datetime | None = None
    draft_step: int | None = None
    questions: list[QuestionIn] = []


# ---------- responses ----------

class OptionOut(APIModel):
    id: int
    position: int
    text: str


class QuestionOut(APIModel):
    id: int
    position: int
    type: QuestionType
    text: str
    is_required: bool
    options: list[OptionOut]


class SurveySummary(APIModel):
    id: int
    title: str
    description: str | None
    status: SurveyStatus
    category_id: int | None
    category_name: str | None
    reward_per_response: Money | None
    target_responses: int | None
    estimated_minutes: int | None
    response_count: int
    question_count: int
    estimated_cost: Money
    ends_at: UTCDateTime | None
    published_at: UTCDateTime | None
    closed_at: UTCDateTime | None
    created_at: UTCDateTime
    updated_at: UTCDateTime
    draft_step: int | None
    share_slug: str | None


class SurveyDetail(SurveySummary):
    questions: list[QuestionOut]


class StatusCounts(BaseModel):
    draft: int = 0
    active: int = 0
    closed: int = 0
    total: int = 0


class ActiveSurveyProgress(APIModel):
    id: int
    title: str
    response_count: int
    target_responses: int | None
    reward_per_response: Money | None
    ends_at: UTCDateTime | None


class DashboardOut(BaseModel):
    counts: StatusCounts
    total_responses: int
    awaiting_review: int
    estimated_total_cost: Money
    rewards_paid: Money
    active_surveys: list[ActiveSurveyProgress]


class ShareLinkOut(BaseModel):
    slug: str
    url: str
