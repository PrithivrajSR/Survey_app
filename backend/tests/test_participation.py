"""Phase 4: contributors finding, starting, answering and submitting surveys."""

import uuid
from datetime import timedelta
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.models import (
    Category,
    ContributorProfile,
    Notification,
    NotificationType,
    Question,
    QuestionOption,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
)
from app.schemas.common import utcnow

API = "/api/v1"


@pytest.fixture
def category(db):
    cat = Category(name=f"Cat {uuid.uuid4().hex[:8]}", icon="*")
    db.add(cat)
    db.commit()
    return cat


@pytest.fixture
def make_survey(db, maker, category):
    """Insert a survey directly. questions: list of (type, required, [option texts])."""

    def _make(
        questions=None,
        status=SurveyStatus.ACTIVE,
        reward="20.00",
        target=10,
        minutes=None,
        ends_at="future",
        title=None,
        category_id="default",
        company_id=None,
        published_at=None,
    ) -> Survey:
        if questions is None:
            questions = [
                (QuestionType.SINGLE, True, ["Daily", "Weekly", "Never"]),
                (QuestionType.MULTIPLE, False, ["A", "B", "C"]),
                (QuestionType.RATING, True, []),
                (QuestionType.TEXT, False, []),
            ]
        survey = Survey(
            company_id=company_id or maker.id,
            category_id=category.id if category_id == "default" else category_id,
            title=title or f"Survey {uuid.uuid4().hex[:8]}",
            description="About things",
            status=status,
            reward_per_response=Decimal(reward) if reward is not None else None,
            target_responses=target,
            estimated_minutes=minutes,
            ends_at=utcnow() + timedelta(days=5) if ends_at == "future" else ends_at,
            published_at=published_at or utcnow(),
        )
        for position, (qtype, required, options) in enumerate(questions, start=1):
            question = Question(position=position, type=qtype, text=f"Q{position}", is_required=required)
            question.options = [QuestionOption(position=i, text=t) for i, t in enumerate(options, start=1)]
            survey.questions.append(question)
        db.add(survey)
        db.commit()
        db.refresh(survey)
        return survey

    return _make


def ids(res):
    assert res.status_code == 200, res.text
    return [s["id"] for s in res.json()]


def start(client, account, survey_id):
    return client.post(f"{API}/surveys/{survey_id}/start", headers=account.headers)


def save(client, account, response_id, answers):
    return client.put(f"{API}/my/responses/{response_id}/answers", json={"answers": answers}, headers=account.headers)


def submit(client, account, response_id):
    return client.post(f"{API}/my/responses/{response_id}/submit", headers=account.headers)


def full_answers(survey, single_index=0, text="I like it a lot"):
    q = survey.questions
    return [
        {"question_id": q[0].id, "option_ids": [q[0].options[single_index].id]},
        {"question_id": q[1].id, "option_ids": [q[1].options[0].id, q[1].options[2].id]},
        {"question_id": q[2].id, "rating": 4},
        {"question_id": q[3].id, "text": text},
    ]


def add_response(db, survey, status, contributor_id):
    db.add(Response(survey_id=survey.id, contributor_id=contributor_id, status=status, started_at=utcnow()))
    db.commit()


# ---------- categories ----------

def test_categories_any_logged_in_user(client, maker, contributor, category):
    for account in (maker, contributor):
        res = client.get(f"{API}/categories", headers=account.headers)
        assert res.status_code == 200
        assert {"id": category.id, "name": category.name, "icon": "*"} in res.json()
    assert client.get(f"{API}/categories").status_code == 401


# ---------- discover ----------

def test_discover_lists_only_open_unstarted_surveys(client, db, contributor, make_account, make_survey):
    open_survey = make_survey()
    no_end = make_survey(ends_at=None, target=None)
    draft = make_survey(status=SurveyStatus.DRAFT)
    closed = make_survey(status=SurveyStatus.CLOSED)
    expired = make_survey(ends_at=utcnow() - timedelta(minutes=1))
    full = make_survey(target=1)
    other = make_account("contributor")
    add_response(db, full, ResponseStatus.APPROVED, other.id)
    started = make_survey()
    assert start(client, contributor, started.id).status_code == 200

    found = ids(client.get(f"{API}/surveys", headers=contributor.headers))
    assert open_survey.id in found and no_end.id in found
    for survey in (draft, closed, expired, full, started):
        assert survey.id not in found

    card = next(s for s in client.get(f"{API}/surveys", headers=contributor.headers).json() if s["id"] == open_survey.id)
    assert card["company_name"] == "Test Company"
    assert card["question_count"] == 4
    assert card["reward_per_response"] == 20.0
    assert card["category"]["id"] == open_survey.category_id
    assert card["ends_at"].endswith("Z")


def test_discover_filters_by_category_and_search(client, db, contributor, make_survey, category):
    other_cat = Category(name=f"Other {uuid.uuid4().hex[:8]}")
    db.add(other_cat)
    db.commit()
    tag = uuid.uuid4().hex[:8]
    a = make_survey(title=f"Coffee habits {tag}")
    b = make_survey(title=f"Tea habits {tag}", category_id=other_cat.id)

    assert set(ids(client.get(f"{API}/surveys?q={tag}", headers=contributor.headers))) == {a.id, b.id}
    assert ids(client.get(f"{API}/surveys?q=COFFEE habits {tag}", headers=contributor.headers)) == [a.id]
    by_id = ids(client.get(f"{API}/surveys?category={category.id}", headers=contributor.headers))
    assert a.id in by_id and b.id not in by_id
    by_name = ids(client.get(f"{API}/surveys?category={other_cat.name.upper()}", headers=contributor.headers))
    assert b.id in by_name and a.id not in by_name
    assert set(ids(client.get(f"{API}/surveys?category=All&q={tag}", headers=contributor.headers))) == {a.id, b.id}


def test_discover_is_contributor_only(client, maker):
    for path in ("/surveys", "/surveys/recommended", "/surveys/recent", "/my/surveys"):
        assert client.get(f"{API}{path}", headers=maker.headers).status_code == 403


def test_recommended_prefers_interests_then_reward(client, db, make_account, make_survey, category):
    person = make_account("contributor")
    # Hide everything else from this person so the top 5 are ours.
    for survey_id in db.scalars(select(Survey.id).where(Survey.status == SurveyStatus.ACTIVE)):
        add_response(db, db.get(Survey, survey_id), ResponseStatus.IN_PROGRESS, person.id)
    profile = db.get(ContributorProfile, person.id)
    profile.interests = [category.name.lower()]
    db.commit()

    other_cat = Category(name=f"Other {uuid.uuid4().hex[:8]}")
    db.add(other_cat)
    db.commit()
    rich_other = make_survey(reward="99.00", category_id=other_cat.id)
    cheap_match = make_survey(reward="5.00")
    rich_match = make_survey(reward="30.00")

    found = ids(client.get(f"{API}/surveys/recommended", headers=person.headers))
    assert found[:3] == [rich_match.id, cheap_match.id, rich_other.id]
    for _ in range(4):
        make_survey()
    assert len(ids(client.get(f"{API}/surveys/recommended", headers=person.headers))) == 5


def test_recent_newest_first_limit_5(client, db, make_account, make_survey):
    person = make_account("contributor")
    now = utcnow()
    older = make_survey(published_at=now - timedelta(days=2))
    newer = make_survey(published_at=now + timedelta(seconds=30))
    found = ids(client.get(f"{API}/surveys/recent", headers=person.headers))
    assert len(found) <= 5
    assert found[0] == newer.id
    assert older.id not in found[:1]


# ---------- survey detail ----------

def test_get_survey_with_questions_and_my_response(client, contributor, make_survey):
    survey = make_survey()
    res = client.get(f"{API}/surveys/{survey.id}", headers=contributor.headers)
    assert res.status_code == 200
    body = res.json()
    assert body["is_open"] is True and body["my_response"] is None
    assert [q["type"] for q in body["questions"]] == ["single", "multiple", "rating", "text"]
    assert [o["text"] for o in body["questions"][0]["options"]] == ["Daily", "Weekly", "Never"]

    response_id = start(client, contributor, survey.id).json()["id"]
    q = survey.questions
    save(client, contributor, response_id, [{"question_id": q[0].id, "option_ids": [q[0].options[1].id]}])
    mine = client.get(f"{API}/surveys/{survey.id}", headers=contributor.headers).json()["my_response"]
    assert mine["id"] == response_id and mine["status"] == "in_progress"
    assert mine["answers"] == [{"question_id": q[0].id, "option_ids": [q[0].options[1].id], "text": None, "rating": None}]
    assert mine["progress"] == {"answered_count": 1, "question_count": 4, "progress_percent": 25}


def test_get_survey_hidden_unless_active_or_already_responded(client, db, contributor, make_account, make_survey):
    draft = make_survey(status=SurveyStatus.DRAFT)
    closed = make_survey(status=SurveyStatus.CLOSED)
    assert client.get(f"{API}/surveys/{draft.id}", headers=contributor.headers).status_code == 404
    assert client.get(f"{API}/surveys/{closed.id}", headers=contributor.headers).status_code == 404
    assert client.get(f"{API}/surveys/999999", headers=contributor.headers).status_code == 404

    add_response(db, closed, ResponseStatus.APPROVED, contributor.id)
    res = client.get(f"{API}/surveys/{closed.id}", headers=contributor.headers)
    assert res.status_code == 200
    assert res.json()["is_open"] is False and res.json()["my_response"]["status"] == "approved"

    maker2 = make_account("maker")
    assert client.get(f"{API}/surveys/{closed.id}", headers=maker2.headers).status_code == 403


# ---------- start ----------

def test_start_creates_one_response_per_survey(client, db, contributor, make_survey):
    survey = make_survey()
    first = start(client, contributor, survey.id)
    assert first.status_code == 200
    body = first.json()
    assert body["status"] == "in_progress" and body["survey_id"] == survey.id
    assert body["reward_per_response"] == 20.0
    assert body["progress"] == {"answered_count": 0, "question_count": 4, "progress_percent": 0}
    second = start(client, contributor, survey.id)
    assert second.json()["id"] == body["id"]
    count = db.scalar(
        select(Response.id).where(Response.survey_id == survey.id, Response.contributor_id == contributor.id)
    )
    assert count == body["id"]
    assert len(db.scalars(select(Response).where(Response.survey_id == survey.id)).all()) == 1


def test_start_refuses_closed_expired_full_and_draft(client, db, contributor, make_account, make_survey):
    closed = make_survey(status=SurveyStatus.CLOSED)
    expired = make_survey(ends_at=utcnow() - timedelta(hours=1))
    full = make_survey(target=1)
    add_response(db, full, ResponseStatus.APPROVED, make_account("contributor").id)
    for survey in (closed, expired, full):
        res = start(client, contributor, survey.id)
        assert res.status_code == 409, res.text
    assert start(client, contributor, make_survey(status=SurveyStatus.DRAFT).id).status_code == 404
    assert start(client, contributor, 999999).status_code == 404


def test_start_target_counts_only_approved(client, db, contributor, make_account, make_survey):
    survey = make_survey(target=1)
    add_response(db, survey, ResponseStatus.SUBMITTED, make_account("contributor").id)
    assert start(client, contributor, survey.id).status_code == 200


def test_start_is_contributor_only(client, maker, make_survey):
    assert start(client, maker, make_survey().id).status_code == 403


# ---------- save answers ----------

def test_save_answers_and_replace(client, contributor, make_survey):
    survey = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    res = save(client, contributor, response_id, full_answers(survey))
    assert res.status_code == 200, res.text
    assert res.json()["progress"]["progress_percent"] == 100

    q = survey.questions
    # Replace one question; the others keep their answers.
    res = save(client, contributor, response_id, [{"question_id": q[1].id, "option_ids": [q[1].options[1].id]}])
    assert res.json()["progress"]["answered_count"] == 4
    answers = client.get(f"{API}/surveys/{survey.id}", headers=contributor.headers).json()["my_response"]["answers"]
    by_q = {a["question_id"]: a for a in answers}
    assert by_q[q[1].id]["option_ids"] == [q[1].options[1].id]
    assert by_q[q[2].id]["rating"] == 4
    assert by_q[q[3].id]["text"] == "I like it a lot"

    # Sending no value clears the answer.
    res = save(client, contributor, response_id, [{"question_id": q[3].id}])
    assert res.json()["progress"]["answered_count"] == 3


@pytest.mark.parametrize(
    "build",
    [
        lambda q, other: {"question_id": q[0].id, "option_ids": [q[0].options[0].id, q[0].options[1].id]},
        lambda q, other: {"question_id": q[0].id, "option_ids": []},
        lambda q, other: {"question_id": q[0].id, "option_ids": [q[1].options[0].id]},
        lambda q, other: {"question_id": q[1].id, "option_ids": [999999]},
        lambda q, other: {"question_id": q[2].id, "rating": 0},
        lambda q, other: {"question_id": q[2].id, "rating": 6},
        lambda q, other: {"question_id": q[2].id, "text": "five"},
        lambda q, other: {"question_id": q[3].id, "option_ids": [q[0].options[0].id]},
        lambda q, other: {"question_id": q[0].id, "rating": 3},
        lambda q, other: {"question_id": other.questions[0].id, "option_ids": [other.questions[0].options[0].id]},
    ],
)
def test_save_answers_validation(client, contributor, make_survey, build):
    survey = make_survey()
    other = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    res = save(client, contributor, response_id, [build(survey.questions, other)])
    assert res.status_code == 400, res.text


def test_save_rejects_duplicate_question_in_one_request(client, contributor, make_survey):
    survey = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    q = survey.questions
    res = save(client, contributor, response_id, [{"question_id": q[2].id, "rating": 2}, {"question_id": q[2].id, "rating": 3}])
    assert res.status_code == 400


def test_save_only_owner_and_only_in_progress(client, db, contributor, make_account, make_survey):
    survey = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    intruder = make_account("contributor")
    assert save(client, intruder, response_id, full_answers(survey)).status_code == 404
    assert submit(client, intruder, response_id).status_code == 404
    assert save(client, contributor, 999999, full_answers(survey)).status_code == 404

    maker2 = make_account("maker")
    assert save(client, maker2, response_id, full_answers(survey)).status_code == 403

    save(client, contributor, response_id, full_answers(survey))
    assert submit(client, contributor, response_id).status_code == 200
    assert save(client, contributor, response_id, full_answers(survey)).status_code == 409
    assert submit(client, contributor, response_id).status_code == 409


def test_save_and_submit_refused_after_survey_closes(client, db, contributor, make_survey):
    survey = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    save(client, contributor, response_id, full_answers(survey))
    db.refresh(survey)
    survey.status = SurveyStatus.CLOSED
    db.commit()
    assert save(client, contributor, response_id, full_answers(survey)).status_code == 409
    assert submit(client, contributor, response_id).status_code == 409


# ---------- submit ----------

def test_submit_requires_required_questions(client, contributor, make_survey):
    survey = make_survey()
    response_id = start(client, contributor, survey.id).json()["id"]
    q = survey.questions
    save(client, contributor, response_id, [{"question_id": q[0].id, "option_ids": [q[0].options[0].id]}])
    res = submit(client, contributor, response_id)
    assert res.status_code == 400
    assert "3" in res.json()["detail"]  # the rating question is missing
    # Optional questions (multiple, text) may stay empty.
    save(client, contributor, response_id, [{"question_id": q[2].id, "rating": 5}])
    assert submit(client, contributor, response_id).json()["status"] == "submitted"


def test_submit_sets_submitted_and_notifies(client, db, contributor, make_survey):
    survey = make_survey(minutes=4)
    response_id = start(client, contributor, survey.id).json()["id"]
    response = db.get(Response, response_id)
    response.started_at = utcnow() - timedelta(minutes=3)
    db.commit()
    save(client, contributor, response_id, full_answers(survey))
    res = submit(client, contributor, response_id)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["status"] == "submitted" and body["submitted_at"] and body["reward_per_response"] == 20.0

    db.expire_all()
    assert db.get(Response, response_id).review_feedback is None
    note = db.scalars(
        select(Notification).where(Notification.user_id == contributor.id).order_by(Notification.id.desc())
    ).first()
    assert note.type == NotificationType.COMPLETION
    assert survey.title in note.message and "₹20" in note.message


def test_auto_flag_too_fast(client, db, contributor, make_survey):
    survey = make_survey(minutes=10)  # 25% = 2.5 minutes
    response_id = start(client, contributor, survey.id).json()["id"]
    save(client, contributor, response_id, full_answers(survey))
    res = submit(client, contributor, response_id)
    assert res.json()["status"] == "flagged"
    db.expire_all()
    assert "faster" in db.get(Response, response_id).review_feedback


def test_auto_flag_empty_required_text(client, db, contributor, make_survey):
    survey = make_survey(questions=[(QuestionType.TEXT, True, []), (QuestionType.RATING, True, [])])
    response_id = start(client, contributor, survey.id).json()["id"]
    q = survey.questions
    save(client, contributor, response_id, [{"question_id": q[0].id, "text": "  . "}, {"question_id": q[1].id, "rating": 3}])
    assert submit(client, contributor, response_id).json()["status"] == "flagged"

    survey2 = make_survey(questions=[(QuestionType.TEXT, True, [])])
    rid2 = start(client, contributor, survey2.id).json()["id"]
    save(client, contributor, rid2, [{"question_id": survey2.questions[0].id, "text": "ok fine"}])
    assert submit(client, contributor, rid2).json()["status"] == "submitted"


def test_auto_flag_same_option_for_every_single_choice(client, contributor, make_survey):
    three_singles = [(QuestionType.SINGLE, True, ["a", "b", "c"])] * 3

    def run(picks):
        survey = make_survey(questions=three_singles)
        response_id = start(client, contributor, survey.id).json()["id"]
        answers = [{"question_id": q.id, "option_ids": [q.options[i].id]} for q, i in zip(survey.questions, picks)]
        save(client, contributor, response_id, answers)
        return submit(client, contributor, response_id).json()["status"]

    assert run([0, 0, 0]) == "flagged"
    assert run([0, 1, 0]) == "submitted"

    # Only two single-choice questions: same answer is fine.
    survey = make_survey(questions=[(QuestionType.SINGLE, True, ["a", "b"])] * 2)
    response_id = start(client, contributor, survey.id).json()["id"]
    save(client, contributor, response_id, [{"question_id": q.id, "option_ids": [q.options[0].id]} for q in survey.questions])
    assert submit(client, contributor, response_id).json()["status"] == "submitted"


# ---------- my surveys ----------

def test_my_surveys_tabs(client, db, make_account, make_survey):
    person = make_account("contributor")
    ongoing = make_survey()
    pending = make_survey()
    flagged = make_survey()
    approved = make_survey()
    rejected = make_survey()

    rid = start(client, person, ongoing.id).json()["id"]
    q = ongoing.questions
    save(client, person, rid, [{"question_id": q[0].id, "option_ids": [q[0].options[0].id]}])
    for survey in (pending, flagged, approved, rejected):
        r = start(client, person, survey.id).json()["id"]
        save(client, person, r, full_answers(survey))
        submit(client, person, r)
    status_for = {flagged.id: ResponseStatus.FLAGGED, approved.id: ResponseStatus.APPROVED,
                  rejected.id: ResponseStatus.REJECTED}
    for survey_id, new_status in status_for.items():
        response = db.scalar(select(Response).where(Response.survey_id == survey_id, Response.contributor_id == person.id))
        response.status = new_status
    db.commit()

    def tab(name):
        res = client.get(f"{API}/my/surveys?tab={name}", headers=person.headers)
        assert res.status_code == 200, res.text
        return res.json()

    ongoing_items = tab("ongoing")
    assert [i["survey"]["id"] for i in ongoing_items] == [ongoing.id]
    assert ongoing_items[0]["progress"] == {"answered_count": 1, "question_count": 4, "progress_percent": 25}
    assert ongoing_items[0]["response_id"] == rid
    assert [i["survey"]["id"] for i in tab("completed")] == [approved.id]
    assert {i["survey"]["id"] for i in tab("pending")} == {pending.id, flagged.id}
    assert client.get(f"{API}/my/surveys", headers=person.headers).json() == ongoing_items
    assert client.get(f"{API}/my/surveys?tab=rejected", headers=person.headers).status_code == 422
