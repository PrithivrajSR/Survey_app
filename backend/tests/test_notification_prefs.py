"""notify() follows each person's notification settings."""

from decimal import Decimal

from sqlalchemy import select

from app.models import (
    Notification,
    Question,
    QuestionType,
    Response,
    ResponseStatus,
    Survey,
    SurveyStatus,
)
from app.schemas.common import utcnow

API = "/api/v1"


def _survey(db, maker_id, target=4) -> Survey:
    survey = Survey(
        company_id=maker_id, title="Prefs Survey", status=SurveyStatus.ACTIVE,
        reward_per_response=Decimal("10"), target_responses=target, estimated_minutes=1,
        published_at=utcnow(),
    )
    survey.questions.append(Question(position=1, type=QuestionType.TEXT, text="Anything?", is_required=False))
    db.add(survey)
    db.commit()
    return survey


def _titles(db, user_id) -> list[str]:
    db.expire_all()
    return list(db.scalars(select(Notification.title).where(Notification.user_id == user_id)
                           .order_by(Notification.id)))


def _submit(client, account, survey_id) -> int:
    response_id = client.post(f"{API}/surveys/{survey_id}/start", headers=account.headers).json()["id"]
    res = client.post(f"{API}/my/responses/{response_id}/submit", headers=account.headers)
    assert res.status_code == 200, res.text
    return response_id


def test_contributor_push_switch_controls_notifications(client, db, maker, make_account):
    survey = _survey(db, maker.id)
    quiet = make_account("contributor")
    res = client.put(f"{API}/me/preferences", headers=quiet.headers,
                     json={"notification_prefs": {"push": False}})
    assert res.status_code == 200, res.text
    response_id = _submit(client, quiet, survey.id)
    client.post(f"{API}/company/responses/{response_id}/approve", headers=maker.headers, json={})
    assert _titles(db, quiet.id) == []

    chatty = make_account("contributor")  # push is on by default
    response_id = _submit(client, chatty, survey.id)
    client.post(f"{API}/company/responses/{response_id}/approve", headers=maker.headers, json={})
    assert _titles(db, chatty.id) == ["Survey Completed", "Reward Credited"]


def test_company_new_responses_switch(client, db, maker, make_account):
    survey = _survey(db, maker.id)
    _submit(client, make_account("contributor"), survey.id)
    assert "New Response" not in _titles(db, maker.id)  # off by default

    client.put(f"{API}/company/preferences", headers=maker.headers,
               json={"notification_prefs": {"newResponses": True}})
    _submit(client, make_account("contributor"), survey.id)
    assert _titles(db, maker.id).count("New Response") == 1


def test_company_response_target_milestones(client, db, make_account):
    maker = make_account("maker")
    survey = _survey(db, maker.id, target=4)
    for _ in range(4):
        response_id = _submit(client, make_account("contributor"), survey.id)
        res = client.post(f"{API}/company/responses/{response_id}/approve", headers=maker.headers, json={})
        assert res.status_code == 200, res.text
    # 2/4 = 50%, 3/4 = 75%, 4/4 = 100%; the first approval (25%) says nothing.
    assert _titles(db, maker.id) == ["50% of Target Reached", "75% of Target Reached", "Response Target Reached"]

    # Switching it off stops them.
    other = make_account("maker")
    client.put(f"{API}/company/preferences", headers=other.headers,
               json={"notification_prefs": {"responseTarget": False}})
    small = _survey(db, other.id, target=1)
    response_id = _submit(client, make_account("contributor"), small.id)
    client.post(f"{API}/company/responses/{response_id}/approve", headers=other.headers, json={})
    assert _titles(db, other.id) == []
    assert db.get(Response, response_id).status == ResponseStatus.APPROVED
