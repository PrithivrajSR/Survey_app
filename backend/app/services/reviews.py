"""Company review of responses: listing, readable answers, approve / reject / flag, CSV export."""

import csv
import io
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    Answer,
    ContributorProfile,
    NotificationType,
    Question,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
    TransactionType,
    WalletTransaction,
)
from app.services.participation import AUTO_FLAG_PREFIX
from app.schemas.common import utcnow
from app.schemas.rewards import AnswerOut, CompanyResponseDetail, CompanyResponseItem
from app.services import wallet
from app.services.alerts import check_response_alerts
from app.services.notifications import notify

# A response can be reviewed (approved, rejected or flagged) only from these states.
REVIEWABLE = {ResponseStatus.SUBMITTED, ResponseStatus.UNDER_REVIEW, ResponseStatus.FLAGGED}


def _company_query(company_id: int) -> Select:
    """Rows of (Response, Survey, ContributorProfile) for the company's submitted responses."""
    return (
        select(Response, Survey, ContributorProfile)
        .join(Survey, Survey.id == Response.survey_id)
        .join(ContributorProfile, ContributorProfile.user_id == Response.contributor_id)
        .where(Survey.company_id == company_id, Response.status != ResponseStatus.IN_PROGRESS)
    )


def _item(response: Response, survey: Survey, profile: ContributorProfile) -> dict:
    return dict(
        id=response.id,
        survey_id=survey.id,
        survey_title=survey.title,
        contributor_id=profile.user_id,
        contributor_name=profile.full_name,
        status=response.status,
        started_at=response.started_at,
        submitted_at=response.submitted_at,
        reviewed_at=response.reviewed_at,
        review_feedback=response.review_feedback,
        reward_amount=survey.reward_per_response or Decimal("0"),
    )


def list_responses(db: Session, company_id: int, survey_id: int | None = None,
                   status_filter: ResponseStatus | None = None, q: str | None = None) -> list[CompanyResponseItem]:
    query = _company_query(company_id)
    if survey_id is not None:
        query = query.where(Response.survey_id == survey_id)
    if status_filter is not None:
        query = query.where(Response.status == status_filter)
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        query = query.where(or_(ContributorProfile.full_name.ilike(pattern), Survey.title.ilike(pattern)))
    query = query.order_by(Response.submitted_at.desc(), Response.id.desc())
    return [CompanyResponseItem(**_item(r, s, p)) for r, s, p in db.execute(query).all()]


def get_owned(db: Session, company_id: int, response_id: int, lock: bool = False) -> Response:
    """The company's response, or 404 (also for another company's response)."""
    query = (
        select(Response)
        .join(Survey, Survey.id == Response.survey_id)
        .where(
            Response.id == response_id,
            Survey.company_id == company_id,
            Response.status != ResponseStatus.IN_PROGRESS,
        )
    )
    if lock:
        query = query.with_for_update(of=Response).execution_options(populate_existing=True)
    response = db.scalar(query)
    if response is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Response not found.")
    return response


def readable_answers(db: Session, response: Response) -> list[AnswerOut]:
    """One entry per question of the survey, in question order."""
    questions = db.scalars(
        select(Question)
        .where(Question.survey_id == response.survey_id)
        .options(selectinload(Question.options))
        .order_by(Question.position, Question.id)
    ).all()
    answers = db.scalars(select(Answer).where(Answer.response_id == response.id)).all()
    by_question: dict[int, list[Answer]] = {}
    for answer in answers:
        by_question.setdefault(answer.question_id, []).append(answer)

    return [
        AnswerOut(
            question_id=question.id,
            position=question.position,
            type=question.type,
            question=question.text,
            answer=_answer_text(question, by_question.get(question.id, [])),
        )
        for question in questions
    ]


def _answer_text(question: Question, answers: list[Answer]) -> str:
    if question.type in (QuestionType.SINGLE, QuestionType.MULTIPLE):
        chosen = {a.option_id for a in answers if a.option_id is not None}
        return ", ".join(o.text for o in question.options if o.id in chosen)
    if question.type == QuestionType.RATING:
        ratings = [a.rating_value for a in answers if a.rating_value is not None]
        return str(ratings[0]) if ratings else ""
    texts = [a.text_value.strip() for a in answers if a.text_value and a.text_value.strip()]
    return texts[0] if texts else ""


def detail(db: Session, company_id: int, response_id: int) -> CompanyResponseDetail:
    row = db.execute(_company_query(company_id).where(Response.id == response_id)).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Response not found.")
    response, survey, profile = row
    return CompanyResponseDetail(**_item(response, survey, profile), answers=readable_answers(db, response))


def _check_reviewable(response: Response) -> None:
    if response.status not in REVIEWABLE:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"This response is already {response.status.value.replace('_', ' ')} and can't be changed.",
        )


def _clean(feedback: str | None) -> str | None:
    return feedback.strip() if feedback and feedback.strip() else None


def approve(db: Session, company_id: int, response_id: int, feedback: str | None) -> None:
    """Approve and pay the reward in one transaction; close the survey once its target is reached."""
    response = get_owned(db, company_id, response_id, lock=True)
    _check_reviewable(response)
    already_paid = db.scalar(
        select(WalletTransaction.id).where(
            WalletTransaction.reference_type == "response",
            WalletTransaction.reference_id == response.id,
            WalletTransaction.type == TransactionType.SURVEY_REWARD,
        )
    )
    if already_paid is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "This response has already been paid.")

    survey = db.get(Survey, response.survey_id)
    reward = survey.reward_per_response or Decimal("0")

    response.status = ResponseStatus.APPROVED
    response.reviewed_at = utcnow()
    if _clean(feedback):
        response.review_feedback = _clean(feedback)
    elif response.review_feedback and response.review_feedback.startswith(AUTO_FLAG_PREFIX):
        response.review_feedback = None  # the company overruled the automatic flag

    if reward > 0:
        wallet.credit(
            db, response.contributor_id, reward, TransactionType.SURVEY_REWARD,
            f"Reward for {survey.title}", ("response", response.id),
        )
        message = f"₹{reward:,.2f}".replace(".00", "") + f" has been added to your wallet for \"{survey.title}\"."
    else:
        message = f"Your response to \"{survey.title}\" was approved."
    notify(db, response.contributor_id, NotificationType.REWARD, "Reward Credited" if reward > 0
           else "Response Approved", message)

    db.flush()
    approved_count = db.scalar(
        select(func.count(Response.id)).where(
            Response.survey_id == survey.id, Response.status == ResponseStatus.APPROVED
        )
    )
    _notify_target_milestone(db, survey, approved_count)
    check_response_alerts(db, survey, approved_count)
    if (survey.status == SurveyStatus.ACTIVE and survey.target_responses
            and approved_count >= survey.target_responses):
        survey.status = SurveyStatus.CLOSED
        survey.closed_at = utcnow()
    db.commit()


def reject(db: Session, company_id: int, response_id: int, feedback: str) -> None:
    feedback = _clean(feedback)
    if not feedback:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please give a reason for rejecting this response.")
    response = get_owned(db, company_id, response_id, lock=True)
    _check_reviewable(response)
    survey = db.get(Survey, response.survey_id)
    response.status = ResponseStatus.REJECTED
    response.reviewed_at = utcnow()
    response.review_feedback = feedback
    notify(db, response.contributor_id, NotificationType.SURVEY, "Response Rejected",
           f"Your response to \"{survey.title}\" was not approved. Reason: {feedback}")
    db.commit()


def flag(db: Session, company_id: int, response_id: int, feedback: str | None) -> None:
    response = get_owned(db, company_id, response_id, lock=True)
    _check_reviewable(response)
    response.status = ResponseStatus.FLAGGED
    response.reviewed_at = utcnow()
    if _clean(feedback):
        response.review_feedback = _clean(feedback)
    db.commit()


def export_csv(db: Session, company_id: int, survey_id: int | None) -> str:
    questions: list[Question] = []
    if survey_id is not None:
        survey = db.scalar(select(Survey).where(Survey.id == survey_id, Survey.company_id == company_id))
        if survey is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Survey not found.")
        questions = db.scalars(
            select(Question)
            .where(Question.survey_id == survey_id)
            .options(selectinload(Question.options))
            .order_by(Question.position, Question.id)
        ).all()

    query = _company_query(company_id).options(selectinload(Response.answers))
    if survey_id is not None:
        query = query.where(Response.survey_id == survey_id)
    rows = db.execute(query.order_by(Response.submitted_at.desc(), Response.id.desc())).all()

    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["Contributor", "Survey", "Submitted At", "Status", *[q.text for q in questions]])
    for response, survey, profile in rows:
        by_question: dict[int, list[Answer]] = {}
        for answer in response.answers:
            by_question.setdefault(answer.question_id, []).append(answer)
        submitted = response.submitted_at.strftime("%Y-%m-%d %H:%M UTC") if response.submitted_at else ""
        writer.writerow([
            profile.full_name,
            survey.title,
            submitted,
            response.status.value,
            *[_answer_text(q, by_question.get(q.id, [])) for q in questions],
        ])
    return out.getvalue()


TARGET_MILESTONES = (50, 75, 100)  # percent, matching the "Response Target Alert" setting


def _notify_target_milestone(db: Session, survey: Survey, approved_count: int) -> None:
    """Tell the company when approved responses first reach 50%, 75% or 100% of the target."""
    target = survey.target_responses
    if not target:
        return
    for percent in reversed(TARGET_MILESTONES):
        needed = -(-target * percent // 100)  # ceiling
        if approved_count - 1 < needed <= approved_count:
            notify(
                db,
                survey.company_id,
                NotificationType.SURVEY,
                "Response Target Reached" if percent == 100 else f"{percent}% of Target Reached",
                f"\"{survey.title}\" has {approved_count} of {target} approved responses.",
                setting="responseTarget",
            )
            return
