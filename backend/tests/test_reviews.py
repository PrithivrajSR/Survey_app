"""Phase 5: a company reviewing responses (approve, reject, flag, CSV export)."""

import csv
import io
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.models import (
    Answer,
    ContributorProfile,
    Notification,
    Question,
    QuestionOption,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
    WalletTransaction,
)
from app.schemas.common import utcnow

API = "/api/v1"


def make_survey(db, company_id: int, title: str = "Coffee Survey", reward: str = "20",
                target: int = 10) -> Survey:
    survey = Survey(
        company_id=company_id, title=title, status=SurveyStatus.ACTIVE,
        reward_per_response=Decimal(reward), target_responses=target, estimated_minutes=5,
        published_at=utcnow(),
    )
    survey.questions = [
        Question(position=1, type=QuestionType.SINGLE, text="Favourite drink?",
                 options=[QuestionOption(position=1, text="Tea"), QuestionOption(position=2, text="Coffee")]),
        Question(position=2, type=QuestionType.MULTIPLE, text="Which snacks?",
                 options=[QuestionOption(position=1, text="Chips"), QuestionOption(position=2, text="Nuts"),
                          QuestionOption(position=3, text="Fruit")]),
        Question(position=3, type=QuestionType.RATING, text="Rate us"),
        Question(position=4, type=QuestionType.TEXT, text="Anything else?"),
    ]
    db.add(survey)
    db.commit()
    return survey


def make_response(db, survey: Survey, contributor_id: int,
                  status: ResponseStatus = ResponseStatus.SUBMITTED) -> Response:
    q1, q2, q3, q4 = survey.questions
    response = Response(survey_id=survey.id, contributor_id=contributor_id, status=status,
                        submitted_at=None if status == ResponseStatus.IN_PROGRESS else utcnow())
    response.answers = [
        Answer(question_id=q1.id, option_id=q1.options[1].id),
        Answer(question_id=q2.id, option_id=q2.options[0].id),
        Answer(question_id=q2.id, option_id=q2.options[2].id),
        Answer(question_id=q3.id, rating_value=4),
        Answer(question_id=q4.id, text_value="Great, thanks"),
    ]
    db.add(response)
    db.commit()
    return response


def balance(db, user_id: int) -> Decimal:
    db.expire_all()
    return db.get(ContributorProfile, user_id).wallet_balance


@pytest.fixture
def setup(db, maker, make_account):
    survey = make_survey(db, maker.id)
    person = make_account("contributor", "Asha Rao")
    response = make_response(db, survey, person.id)
    return survey, person, response


def test_list_and_detail(client, db, maker, setup, make_account):
    survey, person, response = setup
    # An in-progress response is not listed.
    other = make_account("contributor", "Ravi Kumar")
    make_response(db, survey, other.id, ResponseStatus.IN_PROGRESS)

    res = client.get(f"{API}/company/responses", headers=maker.headers)
    assert res.status_code == 200
    items = res.json()
    assert [i["id"] for i in items] == [response.id]
    assert items[0]["contributor_name"] == "Asha Rao"
    assert items[0]["survey_title"] == "Coffee Survey"
    assert items[0]["status"] == "submitted"
    assert items[0]["reward_amount"] == 20.0

    assert len(client.get(f"{API}/company/responses?q=asha", headers=maker.headers).json()) == 1
    assert len(client.get(f"{API}/company/responses?q=coffee", headers=maker.headers).json()) == 1
    assert client.get(f"{API}/company/responses?q=zzz", headers=maker.headers).json() == []
    assert client.get(f"{API}/company/responses?status=approved", headers=maker.headers).json() == []
    assert len(client.get(f"{API}/company/responses?survey_id={survey.id}", headers=maker.headers).json()) == 1

    res = client.get(f"{API}/company/responses/{response.id}", headers=maker.headers)
    assert res.status_code == 200
    answers = res.json()["answers"]
    assert [a["question"] for a in answers] == ["Favourite drink?", "Which snacks?", "Rate us", "Anything else?"]
    assert [a["answer"] for a in answers] == ["Coffee", "Chips, Fruit", "4", "Great, thanks"]


def test_approve_pays_exactly_once(client, db, maker, setup):
    survey, person, response = setup
    res = client.post(f"{API}/company/responses/{response.id}/approve", json={"feedback": "Nice"},
                      headers=maker.headers)
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "approved"
    assert res.json()["review_feedback"] == "Nice"
    assert balance(db, person.id) == Decimal("20.00")

    again = client.post(f"{API}/company/responses/{response.id}/approve", headers=maker.headers)
    assert again.status_code == 409
    assert balance(db, person.id) == Decimal("20.00")

    rows = db.scalars(select(WalletTransaction).where(
        WalletTransaction.reference_type == "response", WalletTransaction.reference_id == response.id)).all()
    assert len(rows) == 1 and rows[0].amount == Decimal("20.00")
    notes = db.scalars(select(Notification).where(Notification.user_id == person.id)).all()
    assert any(n.type.value == "reward" for n in notes)

    # Approved responses can't be rejected or flagged.
    assert client.post(f"{API}/company/responses/{response.id}/reject", json={"feedback": "No"},
                       headers=maker.headers).status_code == 409
    assert client.post(f"{API}/company/responses/{response.id}/flag", headers=maker.headers).status_code == 409


def test_approve_from_flagged_and_under_review(client, db, maker, make_account):
    survey = make_survey(db, maker.id)
    for status in (ResponseStatus.FLAGGED, ResponseStatus.UNDER_REVIEW):
        person = make_account("contributor")
        response = make_response(db, survey, person.id, status)
        res = client.post(f"{API}/company/responses/{response.id}/approve", headers=maker.headers)
        assert res.status_code == 200
        assert balance(db, person.id) == Decimal("20.00")


def test_reject_needs_feedback_and_notifies(client, db, maker, setup):
    survey, person, response = setup
    url = f"{API}/company/responses/{response.id}/reject"
    assert client.post(url, json={"feedback": "  "}, headers=maker.headers).status_code == 400
    assert client.post(url, json={}, headers=maker.headers).status_code == 422

    res = client.post(url, json={"feedback": "Answers were random."}, headers=maker.headers)
    assert res.status_code == 200
    assert res.json()["status"] == "rejected"
    assert res.json()["review_feedback"] == "Answers were random."
    assert balance(db, person.id) == Decimal("0.00")
    notes = db.scalars(select(Notification).where(Notification.user_id == person.id)).all()
    assert any("random" in n.message for n in notes)

    # A rejected response can't be approved later.
    assert client.post(f"{API}/company/responses/{response.id}/approve",
                       headers=maker.headers).status_code == 409


def test_flag_then_approve(client, db, maker, setup):
    survey, person, response = setup
    res = client.post(f"{API}/company/responses/{response.id}/flag", json={"feedback": "Too fast"},
                      headers=maker.headers)
    assert res.status_code == 200
    assert res.json()["status"] == "flagged"
    assert client.post(f"{API}/company/responses/{response.id}/approve",
                       headers=maker.headers).status_code == 200


def test_survey_closes_at_target(client, db, maker, make_account):
    survey = make_survey(db, maker.id, target=2)
    responses = [make_response(db, survey, make_account("contributor").id) for _ in range(3)]

    client.post(f"{API}/company/responses/{responses[0].id}/approve", headers=maker.headers)
    db.expire_all()
    assert db.get(Survey, survey.id).status == SurveyStatus.ACTIVE

    client.post(f"{API}/company/responses/{responses[1].id}/approve", headers=maker.headers)
    db.expire_all()
    closed = db.get(Survey, survey.id)
    assert closed.status == SurveyStatus.CLOSED
    assert closed.closed_at is not None


def test_ownership(client, db, setup, make_account):
    survey, person, response = setup
    other_maker = make_account("maker", "Other Co")
    h = other_maker.headers
    assert client.get(f"{API}/company/responses", headers=h).json() == []
    assert client.get(f"{API}/company/responses/{response.id}", headers=h).status_code == 404
    assert client.post(f"{API}/company/responses/{response.id}/approve", headers=h).status_code == 404
    assert client.post(f"{API}/company/responses/{response.id}/reject", json={"feedback": "x"},
                       headers=h).status_code == 404
    assert client.post(f"{API}/company/responses/{response.id}/flag", headers=h).status_code == 404
    assert client.get(f"{API}/company/responses/export.csv?survey_id={survey.id}", headers=h).status_code == 404
    assert balance(db, person.id) == Decimal("0.00")


def test_role_checks(client, setup):
    survey, person, response = setup
    h = {"Authorization": person.headers["Authorization"]}
    assert client.get(f"{API}/company/responses", headers=h).status_code == 403
    assert client.post(f"{API}/company/responses/{response.id}/approve", headers=h).status_code == 403
    assert client.get(f"{API}/company/responses/export.csv", headers=h).status_code == 403
    assert client.get(f"{API}/company/responses").status_code == 401


def test_csv_export(client, db, maker, setup):
    survey, person, response = setup
    res = client.get(f"{API}/company/responses/export.csv?survey_id={survey.id}", headers=maker.headers)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/csv")
    rows = list(csv.reader(io.StringIO(res.text)))
    assert rows[0] == ["Contributor", "Survey", "Submitted At", "Status",
                       "Favourite drink?", "Which snacks?", "Rate us", "Anything else?"]
    assert rows[1][0] == "Asha Rao"
    assert rows[1][1] == "Coffee Survey"
    assert rows[1][3] == "submitted"
    assert rows[1][4:] == ["Coffee", "Chips, Fruit", "4", "Great, thanks"]

    res = client.get(f"{API}/company/responses/export.csv", headers=maker.headers)
    assert res.status_code == 200
    rows = list(csv.reader(io.StringIO(res.text)))
    assert rows[0] == ["Contributor", "Survey", "Submitted At", "Status"]
    assert len(rows) == 2
