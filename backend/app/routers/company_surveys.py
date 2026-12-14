"""Phase 3 (agent: maker-surveys): company survey CRUD, drafts, publish, close, duplicate, share link, dashboard."""

import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.deps import DB, MakerUser
from app.models import (
    Category,
    Question,
    QuestionOption,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
)
from app.schemas.common import Message, utcnow
from app.schemas.surveys import (
    ActiveSurveyProgress,
    DashboardOut,
    QuestionIn,
    ShareLinkOut,
    StatusCounts,
    SurveyDetail,
    SurveyIn,
    SurveySummary,
)
from app.services.alerts import check_deadline_alerts
from app.services.surveys import (
    AWAITING_REVIEW_STATUSES,
    close_expired_surveys,
    close_survey,
    estimated_cost,
    response_counts,
)

router = APIRouter(tags=["company-surveys"])

SHARE_BASE_URL = "https://bloomsurvey.app/s/"
DEFAULT_DURATION_DAYS = 30
DEFAULT_ESTIMATED_MINUTES = 5
CHOICE_TYPES = (QuestionType.SINGLE, QuestionType.MULTIPLE)


# ---------- helpers ----------

def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, detail)


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, detail)


def _get_own_survey(db: DB, user_id: int, survey_id: int) -> Survey:
    """The maker's own survey, or 404 (also for other companies' surveys)."""
    survey = db.get(Survey, survey_id)
    if survey is None or survey.company_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Survey not found.")
    return survey


def _summary_fields(survey: Survey, response_count: int, question_count: int) -> dict:
    return dict(
        id=survey.id,
        title=survey.title,
        description=survey.description,
        status=survey.status,
        category_id=survey.category_id,
        category_name=survey.category.name if survey.category else None,
        reward_per_response=survey.reward_per_response,
        target_responses=survey.target_responses,
        estimated_minutes=survey.estimated_minutes,
        response_count=response_count,
        question_count=question_count,
        estimated_cost=estimated_cost(survey),
        ends_at=survey.ends_at,
        published_at=survey.published_at,
        closed_at=survey.closed_at,
        created_at=survey.created_at,
        updated_at=survey.updated_at,
        draft_step=survey.draft_step,
        share_slug=survey.share_slug,
    )


def _detail(db: DB, survey: Survey) -> SurveyDetail:
    db.refresh(survey)
    count = response_counts(db, [survey.id]).get(survey.id, 0)
    return SurveyDetail(
        **_summary_fields(survey, count, len(survey.questions)),
        questions=survey.questions,
    )


def _naive_utc(value: datetime | None) -> datetime | None:
    """The DB stores naive UTC; times without a zone are taken as UTC."""
    if value is None or value.tzinfo is None:
        return value
    return value.astimezone(timezone.utc).replace(tzinfo=None)


def _validate_fields(db: DB, body: SurveyIn) -> None:
    if not body.title.strip():
        raise _bad_request("Please enter a survey title.")
    if body.category_id is not None and db.get(Category, body.category_id) is None:
        raise _bad_request("Please choose a valid category.")
    if body.reward_per_response is not None and body.reward_per_response < 0:
        raise _bad_request("Reward per response can't be negative.")
    if body.target_responses is not None and body.target_responses < 1:
        raise _bad_request("Target responses must be at least 1.")
    if body.estimated_minutes is not None and body.estimated_minutes < 1:
        raise _bad_request("Estimated time must be at least 1 minute.")


def _build_questions(items: list[QuestionIn]) -> list[Question]:
    questions = []
    for position, item in enumerate(items, start=1):
        question = Question(
            position=position, type=item.type, text=item.text.strip(), is_required=item.is_required
        )
        if item.type in CHOICE_TYPES:
            question.options = [
                QuestionOption(position=i, text=option.text.strip())
                for i, option in enumerate(item.options, start=1)
            ]
        questions.append(question)
    return questions


def _apply(db: DB, survey: Survey, body: SurveyIn) -> None:
    _validate_fields(db, body)
    survey.title = body.title.strip()
    survey.description = body.description
    survey.category_id = body.category_id
    survey.reward_per_response = body.reward_per_response
    survey.target_responses = body.target_responses
    survey.estimated_minutes = body.estimated_minutes
    survey.ends_at = _naive_utc(body.ends_at)
    survey.draft_step = body.draft_step
    survey.questions = _build_questions(body.questions)


def _new_share_slug(db: DB) -> str:
    while True:
        slug = secrets.token_urlsafe(6)  # 8 URL-safe characters
        if not db.scalar(select(Survey.id).where(Survey.share_slug == slug)):
            return slug


def _check_publishable(survey: Survey) -> None:
    """Raises 400 with the first problem that stops the survey from being published."""
    if not (survey.title or "").strip():
        raise _bad_request("Please enter a survey title.")
    if survey.category_id is None:
        raise _bad_request("Please choose a category, so people can find your survey.")
    if not survey.questions:
        raise _bad_request("Add at least one question before publishing.")
    for question in survey.questions:
        if not question.text.strip():
            raise _bad_request(f"Question {question.position} has no text.")
        if question.type in CHOICE_TYPES:
            filled = [o for o in question.options if o.text.strip()]
            if len(filled) < 2 or len(filled) != len(question.options):
                raise _bad_request(f"Question {question.position} needs at least 2 options, and none can be empty.")
    if survey.reward_per_response is None or survey.reward_per_response < 0:
        raise _bad_request("Please set a reward per response (0 or more).")
    if survey.target_responses is None or survey.target_responses < 1:
        raise _bad_request("Please set a target of at least 1 response.")
    if survey.ends_at is not None and survey.ends_at <= utcnow():
        raise _bad_request("The end date must be in the future.")


# ---------- endpoints ----------

@router.get("/company/dashboard", response_model=DashboardOut)
def dashboard(user: MakerUser, db: DB) -> DashboardOut:
    close_expired_surveys(db, user.id)
    check_deadline_alerts(db, user.id)
    db.commit()
    surveys = db.scalars(
        select(Survey).where(Survey.company_id == user.id).order_by(Survey.published_at.desc())
    ).all()
    counts_by_survey = response_counts(db, [s.id for s in surveys])

    counts = StatusCounts(total=len(surveys))
    total_cost = Decimal("0")
    active = []
    for survey in surveys:
        setattr(counts, survey.status.value, getattr(counts, survey.status.value) + 1)
        if survey.status != SurveyStatus.DRAFT:
            total_cost += estimated_cost(survey)
        if survey.status == SurveyStatus.ACTIVE:
            active.append(ActiveSurveyProgress(
                id=survey.id,
                title=survey.title,
                response_count=counts_by_survey.get(survey.id, 0),
                target_responses=survey.target_responses,
                reward_per_response=survey.reward_per_response,
                ends_at=survey.ends_at,
            ))

    awaiting = db.scalar(
        select(func.count(Response.id))
        .join(Survey, Survey.id == Response.survey_id)
        .where(Survey.company_id == user.id, Response.status.in_(AWAITING_REVIEW_STATUSES))
    )
    # Rewards paid so far: each approved response earned its survey's reward.
    rewards_paid = db.scalar(
        select(func.coalesce(func.sum(Survey.reward_per_response), 0))
        .select_from(Response)
        .join(Survey, Survey.id == Response.survey_id)
        .where(Survey.company_id == user.id, Response.status == ResponseStatus.APPROVED)
    )
    return DashboardOut(
        counts=counts,
        total_responses=sum(counts_by_survey.values()),
        awaiting_review=awaiting or 0,
        estimated_total_cost=total_cost,
        rewards_paid=Decimal(rewards_paid or 0),
        active_surveys=active,
    )


@router.get("/company/surveys", response_model=list[SurveySummary])
def list_surveys(
    user: MakerUser,
    db: DB,
    status_filter: Annotated[SurveyStatus | None, Query(alias="status")] = None,
    q: str | None = None,
) -> list[SurveySummary]:
    close_expired_surveys(db, user.id)
    check_deadline_alerts(db, user.id)
    db.commit()
    query = (
        select(Survey)
        .where(Survey.company_id == user.id)
        .options(selectinload(Survey.category))
        .order_by(Survey.updated_at.desc(), Survey.id.desc())
    )
    if status_filter is not None:
        query = query.where(Survey.status == status_filter)
    if q and q.strip():
        query = query.where(func.lower(Survey.title).contains(q.strip().lower()))
    surveys = db.scalars(query).all()

    ids = [s.id for s in surveys]
    counts = response_counts(db, ids)
    question_counts = dict(db.execute(
        select(Question.survey_id, func.count(Question.id))
        .where(Question.survey_id.in_(ids))
        .group_by(Question.survey_id)
    ).all()) if ids else {}
    return [
        SurveySummary(**_summary_fields(s, counts.get(s.id, 0), question_counts.get(s.id, 0)))
        for s in surveys
    ]


@router.post("/company/surveys", response_model=SurveyDetail, status_code=status.HTTP_201_CREATED)
def create_survey(body: SurveyIn, user: MakerUser, db: DB) -> SurveyDetail:
    survey = Survey(company_id=user.id, status=SurveyStatus.DRAFT)
    _apply(db, survey, body)
    db.add(survey)
    db.commit()
    return _detail(db, survey)


@router.get("/company/surveys/{survey_id}", response_model=SurveyDetail)
def get_survey(survey_id: int, user: MakerUser, db: DB) -> SurveyDetail:
    return _detail(db, _get_own_survey(db, user.id, survey_id))


@router.put("/company/surveys/{survey_id}", response_model=SurveyDetail)
def update_survey(survey_id: int, body: SurveyIn, user: MakerUser, db: DB) -> SurveyDetail:
    """Replaces every field and the whole question list. Only drafts can be edited."""
    survey = _get_own_survey(db, user.id, survey_id)
    if survey.status != SurveyStatus.DRAFT:
        raise _conflict("Only draft surveys can be edited. Duplicate it to make changes.")
    _apply(db, survey, body)
    db.commit()
    return _detail(db, survey)


@router.delete("/company/surveys/{survey_id}", response_model=Message)
def delete_survey(survey_id: int, user: MakerUser, db: DB) -> Message:
    """Drafts can always be deleted; published surveys only while nobody has responded."""
    survey = _get_own_survey(db, user.id, survey_id)
    if survey.status != SurveyStatus.DRAFT:
        has_responses = db.scalar(select(Response.id).where(Response.survey_id == survey.id).limit(1))
        if has_responses:
            raise _conflict("This survey has responses, so it can't be deleted. You can close it instead.")
    db.delete(survey)
    db.commit()
    return Message(message="Survey deleted.")


@router.post("/company/surveys/{survey_id}/publish", response_model=SurveyDetail)
def publish_survey(survey_id: int, user: MakerUser, db: DB) -> SurveyDetail:
    survey = _get_own_survey(db, user.id, survey_id)
    if survey.status != SurveyStatus.DRAFT:
        raise _conflict("This survey has already been published.")
    _check_publishable(survey)
    now = utcnow()
    if survey.ends_at is None:
        survey.ends_at = now + timedelta(days=DEFAULT_DURATION_DAYS)
    if survey.estimated_minutes is None:
        survey.estimated_minutes = DEFAULT_ESTIMATED_MINUTES
    survey.status = SurveyStatus.ACTIVE
    survey.published_at = now
    survey.share_slug = survey.share_slug or _new_share_slug(db)
    survey.draft_step = None
    db.commit()
    return _detail(db, survey)


@router.post("/company/surveys/{survey_id}/close", response_model=SurveyDetail)
def close_survey_endpoint(survey_id: int, user: MakerUser, db: DB) -> SurveyDetail:
    survey = _get_own_survey(db, user.id, survey_id)
    if survey.status != SurveyStatus.ACTIVE:
        raise _conflict("Only active surveys can be closed.")
    close_survey(survey)
    db.commit()
    return _detail(db, survey)


@router.post(
    "/company/surveys/{survey_id}/duplicate",
    response_model=SurveyDetail,
    status_code=status.HTTP_201_CREATED,
)
def duplicate_survey(survey_id: int, user: MakerUser, db: DB) -> SurveyDetail:
    original = _get_own_survey(db, user.id, survey_id)
    copy = Survey(
        company_id=user.id,
        status=SurveyStatus.DRAFT,
        title=f"{original.title} (Copy)"[:200],
        description=original.description,
        category_id=original.category_id,
        reward_per_response=original.reward_per_response,
        target_responses=original.target_responses,
        estimated_minutes=original.estimated_minutes,
        # An old end date would block publishing; let the maker pick a new one.
        ends_at=original.ends_at if original.ends_at and original.ends_at > utcnow() else None,
        questions=[
            Question(
                position=q.position,
                type=q.type,
                text=q.text,
                is_required=q.is_required,
                options=[QuestionOption(position=o.position, text=o.text) for o in q.options],
            )
            for q in original.questions
        ],
    )
    db.add(copy)
    db.commit()
    return _detail(db, copy)


@router.get("/company/surveys/{survey_id}/share-link", response_model=ShareLinkOut)
def share_link(survey_id: int, user: MakerUser, db: DB) -> ShareLinkOut:
    survey = _get_own_survey(db, user.id, survey_id)
    if survey.status == SurveyStatus.DRAFT or not survey.share_slug:
        raise _conflict("Publish the survey to get a share link.")
    return ShareLinkOut(slug=survey.share_slug, url=f"{SHARE_BASE_URL}{survey.share_slug}")
