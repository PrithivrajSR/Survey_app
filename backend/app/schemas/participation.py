"""Schemas for phase 4: contributors finding, taking and submitting surveys."""

from typing import Literal

from pydantic import BaseModel, Field

from app.models import QuestionType, ResponseStatus
from app.schemas.common import APIModel, Money, UTCDateTime


class CategoryOut(APIModel):
    id: int
    name: str
    icon: str | None = None


class SurveyCard(APIModel):
    """A survey as shown in lists (dashboard, discover, my surveys)."""

    id: int
    title: str
    description: str | None = None
    category: CategoryOut | None = None
    reward_per_response: Money | None = None
    estimated_minutes: int | None = None
    ends_at: UTCDateTime | None = None
    published_at: UTCDateTime | None = None
    company_name: str
    question_count: int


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


class AnswerOut(BaseModel):
    question_id: int
    option_ids: list[int] = []
    text: str | None = None
    rating: int | None = None


class Progress(BaseModel):
    answered_count: int
    question_count: int
    progress_percent: int


class MyResponseOut(APIModel):
    id: int
    status: ResponseStatus
    started_at: UTCDateTime
    submitted_at: UTCDateTime | None = None
    progress: Progress
    answers: list[AnswerOut]


class SurveyDetail(SurveyCard):
    is_open: bool  # can a new response be started / an in-progress one be saved and submitted
    questions: list[QuestionOut]
    my_response: MyResponseOut | None = None


class AnswerIn(BaseModel):
    """One answer. Send only the field for the question's type:
    single -> option_ids: [one id]; multiple -> option_ids: [ids]; rating -> rating; text -> text.
    Send none of them (all null) to clear the saved answer to that question."""

    question_id: int
    option_ids: list[int] | None = None
    text: str | None = Field(default=None, max_length=5000)
    rating: int | None = None


class SaveAnswersRequest(BaseModel):
    answers: list[AnswerIn]


class ResponseState(BaseModel):
    """Returned by start, save and submit."""

    id: int
    survey_id: int
    status: ResponseStatus
    started_at: UTCDateTime
    submitted_at: UTCDateTime | None = None
    reward_per_response: Money | None = None
    progress: Progress


class MySurveyItem(BaseModel):
    response_id: int
    status: ResponseStatus
    started_at: UTCDateTime
    submitted_at: UTCDateTime | None = None
    reviewed_at: UTCDateTime | None = None
    progress: Progress
    survey: SurveyCard


MySurveysTab = Literal["ongoing", "completed", "pending"]
