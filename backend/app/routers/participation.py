"""Phase 4 (agent: participation): categories, discover, start, save answers, submit, my surveys."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.deps import DB, ContributorUser, CurrentUser
from app.models import Category, Response, ResponseStatus, Survey, SurveyStatus
from app.schemas.common import utcnow
from app.schemas.participation import (
    CategoryOut,
    MyResponseOut,
    MySurveyItem,
    MySurveysTab,
    ResponseState,
    SaveAnswersRequest,
    SurveyCard,
    SurveyDetail,
)
from app.services import participation as svc

router = APIRouter(tags=["participation"])

LIST_LIMIT = 5

TAB_STATUSES = {
    "ongoing": [ResponseStatus.IN_PROGRESS],
    "completed": [ResponseStatus.APPROVED],
    "pending": [ResponseStatus.SUBMITTED, ResponseStatus.UNDER_REVIEW, ResponseStatus.FLAGGED],
}


def _not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "Survey not found.")


def _own_response(db: Session, response_id: int, user_id: int) -> Response:
    response = db.get(Response, response_id)
    if response is None or response.contributor_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Response not found.")
    return response


def _state(response: Response) -> ResponseState:
    return ResponseState(
        id=response.id,
        survey_id=response.survey_id,
        status=response.status,
        started_at=response.started_at,
        submitted_at=response.submitted_at,
        reward_per_response=response.survey.reward_per_response,
        progress=svc.response_progress(response),
    )


def _cards(db: Session, stmt) -> list[SurveyCard]:
    return [SurveyCard(**svc.survey_card(survey, count)) for survey, count in db.execute(stmt).all()]


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(user: CurrentUser, db: DB) -> list[Category]:
    return list(db.scalars(select(Category).order_by(Category.name)))


@router.get("/surveys", response_model=list[SurveyCard])
def discover_surveys(
    user: ContributorUser,
    db: DB,
    category: Annotated[str | None, Query(description="Category id or name")] = None,
    q: str | None = None,
) -> list[SurveyCard]:
    """Open surveys this contributor hasn't started, newest first."""
    stmt = svc.discover_query(user.id, category, q).order_by(Survey.published_at.desc(), Survey.id.desc())
    return _cards(db, stmt)


@router.get("/surveys/recommended", response_model=list[SurveyCard])
def recommended_surveys(user: ContributorUser, db: DB) -> list[SurveyCard]:
    """Surveys in the contributor's interest categories first, then the highest reward."""
    interests = (user.contributor_profile.interests if user.contributor_profile else None) or []
    wanted = {str(name).strip().lower() for name in interests if name}
    rows = db.execute(svc.discover_query(user.id)).all()

    def key(row):
        survey = row[0]
        matches = bool(survey.category and survey.category.name.lower() in wanted)
        return (not matches, -(survey.reward_per_response or 0), -survey.id)

    rows.sort(key=key)
    return [SurveyCard(**svc.survey_card(survey, count)) for survey, count in rows[:LIST_LIMIT]]


@router.get("/surveys/recent", response_model=list[SurveyCard])
def recent_surveys(user: ContributorUser, db: DB) -> list[SurveyCard]:
    stmt = (
        svc.discover_query(user.id)
        .order_by(Survey.published_at.desc(), Survey.id.desc())
        .limit(LIST_LIMIT)
    )
    return _cards(db, stmt)


@router.get("/surveys/{survey_id}", response_model=SurveyDetail)
def get_survey(survey_id: int, user: ContributorUser, db: DB) -> SurveyDetail:
    """For taking a survey: questions, options and the contributor's saved response if any."""
    survey = db.get(Survey, survey_id)
    if survey is None:
        raise _not_found()
    response = db.scalar(
        select(Response).where(Response.survey_id == survey_id, Response.contributor_id == user.id)
    )
    if response is None and survey.status != SurveyStatus.ACTIVE:
        raise _not_found()

    my_response = None
    if response is not None:
        my_response = MyResponseOut(
            id=response.id,
            status=response.status,
            started_at=response.started_at,
            submitted_at=response.submitted_at,
            progress=svc.response_progress(response),
            answers=svc.answers_out(response),
        )
    return SurveyDetail(
        **svc.survey_card(survey, len(survey.questions)),
        is_open=svc.is_open(db, survey),
        questions=survey.questions,
        my_response=my_response,
    )


@router.post("/surveys/{survey_id}/start", response_model=ResponseState)
def start_survey(survey_id: int, user: ContributorUser, db: DB) -> ResponseState:
    """Creates the in_progress response, or returns the existing one (one per survey)."""
    survey = db.get(Survey, survey_id)
    if survey is None or survey.status == SurveyStatus.DRAFT:
        raise _not_found()
    existing = db.scalar(
        select(Response).where(Response.survey_id == survey_id, Response.contributor_id == user.id)
    )
    if existing is not None:
        return _state(existing)
    if not svc.is_open(db, survey):
        raise HTTPException(status.HTTP_409_CONFLICT, "This survey is closed and no longer accepts responses.")
    if not survey.questions:
        raise HTTPException(status.HTTP_409_CONFLICT, "This survey has no questions yet.")

    response = Response(
        survey_id=survey_id,
        contributor_id=user.id,
        status=ResponseStatus.IN_PROGRESS,
        started_at=utcnow(),
    )
    db.add(response)
    try:
        db.commit()
    except IntegrityError:  # a second tap raced us; return the one that won
        db.rollback()
        response = db.scalar(
            select(Response).where(Response.survey_id == survey_id, Response.contributor_id == user.id)
        )
    db.refresh(response)
    return _state(response)


@router.put("/my/responses/{response_id}/answers", response_model=ResponseState)
def save_answers(response_id: int, body: SaveAnswersRequest, user: ContributorUser, db: DB) -> ResponseState:
    response = _own_response(db, response_id, user.id)
    svc.save_answers(db, response, body.answers)
    return _state(response)


@router.post("/my/responses/{response_id}/submit", response_model=ResponseState)
def submit_response(response_id: int, user: ContributorUser, db: DB) -> ResponseState:
    response = _own_response(db, response_id, user.id)
    return _state(svc.submit(db, response))


@router.get("/my/surveys", response_model=list[MySurveyItem])
def my_surveys(user: ContributorUser, db: DB, tab: MySurveysTab = "ongoing") -> list[MySurveyItem]:
    """ongoing = in_progress, completed = approved, pending = submitted/under_review/flagged."""
    responses = db.scalars(
        select(Response)
        .where(Response.contributor_id == user.id, Response.status.in_(TAB_STATUSES[tab]))
        .order_by(Response.updated_at.desc(), Response.id.desc())
    ).all()
    return [
        MySurveyItem(
            response_id=r.id,
            status=r.status,
            started_at=r.started_at,
            submitted_at=r.submitted_at,
            reviewed_at=r.reviewed_at,
            progress=svc.response_progress(r),
            survey=SurveyCard(**svc.survey_card(r.survey, len(r.survey.questions))),
        )
        for r in responses
    ]
