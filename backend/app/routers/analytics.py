"""Phase 6 (agent: account-extras): company analytics."""

from collections import Counter
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from app.deps import DB, MakerUser
from app.models import Response, ResponseStatus, Survey
from app.schemas.account import AnalyticsOut, SeriesPoint, TopSurvey
from app.schemas.common import utcnow

router = APIRouter(tags=["analytics"])

# Bucket size in days for the chart, per period length.
BUCKETS = {7: (1, "day"), 30: (7, "week"), 90: (7, "week"), 365: (30, "month")}
TOP_SURVEYS = 5


def _percent(part: int, whole: int) -> float | None:
    return round(part * 100 / whole, 1) if whole else None


@router.get("/company/analytics", response_model=AnalyticsOut)
def company_analytics(
    user: MakerUser,
    db: DB,
    days: int = 30,
) -> AnalyticsOut:
    """Figures for the last `days` UTC days (today included), own surveys only.

    approval_rate = approved / (approved + rejected) among responses received in the period.
    completion_rate = submitted / started among responses started in the period.
    """
    if days not in BUCKETS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a period of 7, 30, 90 or 365 days.")
    today = utcnow().date()
    start_date = today - timedelta(days=days - 1)
    period_start = datetime.combine(start_date, datetime.min.time())
    own = Response.survey_id.in_(select(Survey.id).where(Survey.company_id == user.id))

    received = db.execute(
        select(Response.survey_id, Response.status, Response.submitted_at)
        .where(own, Response.submitted_at >= period_start)
    ).all()
    statuses = Counter(row.status for row in received)
    approved = statuses[ResponseStatus.APPROVED]
    rejected = statuses[ResponseStatus.REJECTED]

    started_rows = db.execute(
        select(Response.submitted_at).where(own, Response.started_at >= period_start)
    ).all()
    started = len(started_rows)
    submitted = sum(1 for row in started_rows if row.submitted_at is not None)

    step, unit = BUCKETS[days]
    bucket_count = (days + step - 1) // step
    counts = Counter((row.submitted_at.date() - start_date).days // step for row in received)
    series = []
    for i in range(bucket_count):
        bucket_start = start_date + timedelta(days=i * step)
        series.append(SeriesPoint(label=bucket_start.strftime("%d %b"), start=bucket_start, responses=counts[i]))

    per_survey = Counter(row.survey_id for row in received)
    top_ids = [survey_id for survey_id, _ in per_survey.most_common(TOP_SURVEYS)]
    top_surveys = []
    if top_ids:
        surveys = {s.id: s for s in db.scalars(select(Survey).where(Survey.id.in_(top_ids)))}
        approved_totals = dict(db.execute(
            select(Response.survey_id, func.count())
            .where(Response.survey_id.in_(top_ids), Response.status == ResponseStatus.APPROVED)
            .group_by(Response.survey_id)
        ).all())
        for survey_id in top_ids:
            survey = surveys[survey_id]
            done = approved_totals.get(survey_id, 0)
            target = survey.target_responses
            top_surveys.append(TopSurvey(
                id=survey.id,
                title=survey.title,
                status=survey.status,
                responses=per_survey[survey_id],
                approved_total=done,
                target_responses=target,
                target_percent=min(100.0, round(done * 100 / target, 1)) if target else None,
            ))

    return AnalyticsOut(
        days=days,
        period_start=start_date,
        responses_received=len(received),
        approved=approved,
        rejected=rejected,
        approval_rate=_percent(approved, approved + rejected),
        started=started,
        completion_rate=_percent(submitted, started),
        series_unit=unit,
        series=series,
        top_surveys=top_surveys,
    )
