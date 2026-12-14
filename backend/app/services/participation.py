"""Taking surveys: which surveys are open, saving answers (with validation) and submitting.

Rules (BACKEND_PLAN.md sections 4 and 9):
- A survey is open when it is active, its end date (if any) is in the future and it has fewer
  approved responses than its target.
- One response per contributor per survey; answers can be saved only while it is in_progress.
- On submit every required question must be answered, and obviously poor responses are
  flagged automatically (see auto_flag_reasons).
"""

import re
from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session
from sqlalchemy.sql import Select

from app.models import (
    Answer,
    Category,
    Company,
    NotificationType,
    Question,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
)
from app.schemas.common import utcnow
from app.schemas.participation import AnswerIn, AnswerOut, Progress
from app.services.notifications import notify

# Auto-flag thresholds (decision 1).
TOO_FAST_FRACTION = 0.25  # finished in under 25% of estimated_minutes
SAME_OPTION_MIN_QUESTIONS = 3  # same option picked for every single-choice question
MIN_TEXT_CHARS = 2  # a required text answer needs at least this many letters or digits


# Reasons for an automatic flag are for the company only. Contributors never see
# feedback starting with this (see routers/rewards.py), so the checks can't be gamed.
AUTO_FLAG_PREFIX = "Automatically flagged: "


def approved_count_subquery():
    return (
        select(func.count(Response.id))
        .where(Response.survey_id == Survey.id, Response.status == ResponseStatus.APPROVED)
        .correlate(Survey)
        .scalar_subquery()
    )


def question_count_subquery():
    return (
        select(func.count(Question.id))
        .where(Question.survey_id == Survey.id)
        .correlate(Survey)
        .scalar_subquery()
    )


def open_filter(now: datetime):
    """SQL conditions for a survey that accepts new responses."""
    return (
        Survey.status == SurveyStatus.ACTIVE,
        or_(Survey.ends_at.is_(None), Survey.ends_at > now),
        or_(Survey.target_responses.is_(None), approved_count_subquery() < Survey.target_responses),
    )


def is_open(db: Session, survey: Survey, now: datetime | None = None) -> bool:
    now = now or utcnow()
    if survey.status != SurveyStatus.ACTIVE:
        return False
    if survey.ends_at is not None and survey.ends_at <= now:
        return False
    if survey.target_responses is not None:
        approved = db.scalar(
            select(func.count(Response.id)).where(
                Response.survey_id == survey.id, Response.status == ResponseStatus.APPROVED
            )
        )
        if approved >= survey.target_responses:
            return False
    return True


def discover_query(contributor_id: int, category: str | None = None, q: str | None = None) -> Select:
    """Open surveys this contributor hasn't started. Selects (Survey, question_count)."""
    started = select(Response.survey_id).where(Response.contributor_id == contributor_id)
    stmt = (
        select(Survey, question_count_subquery().label("question_count"))
        .join(Company, Company.user_id == Survey.company_id)
        .outerjoin(Category, Category.id == Survey.category_id)
        .where(*open_filter(utcnow()), Survey.id.not_in(started))
    )
    if category and category.strip():
        category = category.strip()
        if category.isdigit():
            stmt = stmt.where(Survey.category_id == int(category))
        elif category.lower() != "all":
            stmt = stmt.where(func.lower(Category.name) == category.lower())
    if q and q.strip():
        like = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Survey.title).like(like),
                func.lower(func.coalesce(Survey.description, "")).like(like),
                func.lower(Company.company_name).like(like),
                func.lower(func.coalesce(Category.name, "")).like(like),
            )
        )
    return stmt


def survey_card(survey: Survey, question_count: int) -> dict:
    return {
        "id": survey.id,
        "title": survey.title,
        "description": survey.description,
        "category": survey.category,
        "reward_per_response": survey.reward_per_response,
        "estimated_minutes": survey.estimated_minutes,
        "ends_at": survey.ends_at,
        "published_at": survey.published_at,
        "company_name": survey.company.company_name,
        "question_count": question_count,
    }


def answered_question_ids(response: Response) -> set[int]:
    return {answer.question_id for answer in response.answers}


def progress(answered: int, total: int) -> Progress:
    percent = round(answered * 100 / total) if total else 0
    return Progress(answered_count=answered, question_count=total, progress_percent=percent)


def response_progress(response: Response) -> Progress:
    return progress(len(answered_question_ids(response)), len(response.survey.questions))


def answers_out(response: Response) -> list[AnswerOut]:
    """Group answer rows into one entry per question, in question order."""
    by_question: dict[int, AnswerOut] = {}
    for row in response.answers:
        out = by_question.setdefault(row.question_id, AnswerOut(question_id=row.question_id))
        if row.option_id is not None:
            out.option_ids.append(row.option_id)
        if row.text_value is not None:
            out.text = row.text_value
        if row.rating_value is not None:
            out.rating = row.rating_value
    order = {q.id: q.position for q in response.survey.questions}
    return sorted(by_question.values(), key=lambda a: order.get(a.question_id, 0))


def _bad(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, detail)


def ensure_can_answer(db: Session, response: Response) -> None:
    if response.status != ResponseStatus.IN_PROGRESS:
        raise HTTPException(status.HTTP_409_CONFLICT, "This survey has already been submitted.")
    survey = response.survey
    if survey.status != SurveyStatus.ACTIVE or (survey.ends_at is not None and survey.ends_at <= utcnow()):
        raise HTTPException(status.HTTP_409_CONFLICT, "This survey has closed and no longer accepts answers.")


def _answer_rows(question: Question, item: AnswerIn) -> list[Answer]:
    """Validate one answer against its question and build the rows to store (empty = cleared)."""
    if item.option_ids is None and item.text is None and item.rating is None:
        return []
    label = f"Question {question.position}"
    if question.type in (QuestionType.SINGLE, QuestionType.MULTIPLE):
        if item.text is not None or item.rating is not None:
            raise _bad(f"{label} is a choice question: send option_ids only.")
        option_ids = list(dict.fromkeys(item.option_ids or []))  # drop duplicates, keep order
        valid = {option.id for option in question.options}
        if any(option_id not in valid for option_id in option_ids):
            raise _bad(f"{label}: that option doesn't belong to this question.")
        if question.type == QuestionType.SINGLE and len(option_ids) != 1:
            raise _bad(f"{label}: please choose exactly one option.")
        return [Answer(question_id=question.id, option_id=option_id) for option_id in option_ids]
    if question.type == QuestionType.RATING:
        if item.option_ids is not None or item.text is not None:
            raise _bad(f"{label} is a rating question: send rating only.")
        if item.rating is None or not 1 <= item.rating <= 5:
            raise _bad(f"{label}: rating must be from 1 to 5.")
        return [Answer(question_id=question.id, rating_value=item.rating)]
    # text
    if item.option_ids is not None or item.rating is not None:
        raise _bad(f"{label} is a text question: send text only.")
    return [Answer(question_id=question.id, text_value=(item.text or "").strip())]


def save_answers(db: Session, response: Response, items: list[AnswerIn]) -> None:
    """Replace the saved answers for the questions sent; other questions keep theirs."""
    ensure_can_answer(db, response)
    questions = {q.id: q for q in response.survey.questions}
    seen: set[int] = set()
    new_rows: list[Answer] = []
    for item in items:
        question = questions.get(item.question_id)
        if question is None:
            raise _bad("One of the answers is for a question that isn't in this survey.")
        if item.question_id in seen:
            raise _bad(f"Question {question.position} was answered twice in the same request.")
        seen.add(item.question_id)
        new_rows.extend(_answer_rows(question, item))

    if seen:
        db.execute(
            delete(Answer).where(Answer.response_id == response.id, Answer.question_id.in_(seen))
        )
    for row in new_rows:
        row.response_id = response.id
        db.add(row)
    response.updated_at = utcnow()  # so "ongoing" lists the most recently worked-on first
    db.commit()
    db.expire(response, ["answers"])


def auto_flag_reasons(response: Response, now: datetime) -> list[str]:
    """Reasons a submitted response looks obviously poor (decision 1). Empty list = looks fine."""
    survey = response.survey
    reasons: list[str] = []

    if survey.estimated_minutes and response.started_at:
        seconds = (now - response.started_at).total_seconds()
        if seconds < survey.estimated_minutes * 60 * TOO_FAST_FRACTION:
            reasons.append("finished much faster than the estimated time")

    answers_by_question: dict[int, list[Answer]] = {}
    for row in response.answers:
        answers_by_question.setdefault(row.question_id, []).append(row)

    for question in survey.questions:
        if question.type == QuestionType.TEXT and question.is_required:
            text = next((a.text_value for a in answers_by_question.get(question.id, [])), None) or ""
            if len(re.findall(r"\w", text)) < MIN_TEXT_CHARS:
                reasons.append("empty answer to a required text question")
                break

    # Which option (by position) was picked for each answered single-choice question.
    picked_positions = []
    for question in survey.questions:
        if question.type != QuestionType.SINGLE:
            continue
        rows = answers_by_question.get(question.id)
        if not rows:
            continue
        position = {o.id: index for index, o in enumerate(question.options)}.get(rows[0].option_id)
        picked_positions.append(position)
    if len(picked_positions) >= SAME_OPTION_MIN_QUESTIONS and len(set(picked_positions)) == 1:
        reasons.append("the same option was picked for every single-choice question")

    return reasons


def submit(db: Session, response: Response) -> Response:
    ensure_can_answer(db, response)
    answered = answered_question_ids(response)
    missing = [q.position for q in response.survey.questions if q.is_required and q.id not in answered]
    if missing:
        listed = ", ".join(str(p) for p in missing)
        raise _bad(f"Please answer all required questions before submitting (question {listed}).")

    now = utcnow()
    reasons = auto_flag_reasons(response, now)
    response.submitted_at = now
    if reasons:
        response.status = ResponseStatus.FLAGGED
        response.review_feedback = AUTO_FLAG_PREFIX + "; ".join(reasons) + "."
    else:
        response.status = ResponseStatus.SUBMITTED

    survey = response.survey
    reward = ""
    if survey.reward_per_response:
        amount = survey.reward_per_response
        shown = f"{amount:,.0f}" if amount == amount.to_integral_value() else f"{amount:,.2f}"
        reward = f" Your reward of ₹{shown} is pending review."
    notify(
        db,
        response.contributor_id,
        NotificationType.COMPLETION,
        "Survey Completed",
        f"Thanks for completing \"{survey.title}\".{reward}",
    )
    notify(
        db,
        survey.company_id,
        NotificationType.SURVEY,
        "New Response",
        f"A new response to \"{survey.title}\" is waiting for your review.",
        setting="newResponses",
    )
    db.commit()
    db.refresh(response)
    return response
