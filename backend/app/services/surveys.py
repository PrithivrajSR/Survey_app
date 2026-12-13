"""Survey helpers other routers can reuse (closing expired surveys, counting responses)."""

from collections.abc import Iterable
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Response, ResponseStatus, Survey, SurveyStatus
from app.schemas.common import utcnow

# Responses that count as "a response" for a survey: everything except unfinished ones.
COUNTED_RESPONSE_STATUSES = (
    ResponseStatus.SUBMITTED,
    ResponseStatus.UNDER_REVIEW,
    ResponseStatus.APPROVED,
    ResponseStatus.REJECTED,
    ResponseStatus.FLAGGED,
)

# Responses the company still has to review.
AWAITING_REVIEW_STATUSES = (
    ResponseStatus.SUBMITTED,
    ResponseStatus.UNDER_REVIEW,
    ResponseStatus.FLAGGED,
)


def close_survey(survey: Survey) -> None:
    """Mark a survey closed. Does not commit."""
    survey.status = SurveyStatus.CLOSED
    survey.closed_at = utcnow()


def close_expired_surveys(db: Session, company_id: int | None = None) -> int:
    """Close active surveys whose ends_at has passed (all companies, or one). Does not commit.

    Returns how many surveys were closed.
    """
    query = select(Survey).where(
        Survey.status == SurveyStatus.ACTIVE,
        Survey.ends_at.is_not(None),
        Survey.ends_at <= utcnow(),
    )
    if company_id is not None:
        query = query.where(Survey.company_id == company_id)
    surveys = db.scalars(query).all()
    for survey in surveys:
        close_survey(survey)
    db.flush()
    return len(surveys)


def response_counts(db: Session, survey_ids: Iterable[int]) -> dict[int, int]:
    """Counted (not in_progress) responses per survey id."""
    ids = list(survey_ids)
    if not ids:
        return {}
    rows = db.execute(
        select(Response.survey_id, func.count(Response.id))
        .where(Response.survey_id.in_(ids), Response.status.in_(COUNTED_RESPONSE_STATUSES))
        .group_by(Response.survey_id)
    ).all()
    return {survey_id: count for survey_id, count in rows}


def estimated_cost(survey: Survey) -> Decimal:
    """target × reward, or 0 while either is missing."""
    if survey.target_responses is None or survey.reward_per_response is None:
        return Decimal("0")
    return survey.reward_per_response * survey.target_responses
