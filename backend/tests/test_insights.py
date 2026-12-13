"""Phase 6: company analytics, contributor activity, streak and leaderboard."""

from datetime import date, timedelta
from decimal import Decimal

from app.models import Response, ResponseStatus, Survey, SurveyStatus, TransactionType, WalletTransaction
from app.schemas.common import utcnow
from app.services.activity import short_name, streak_from_days

API = "/api/v1"


def _survey(db, company_id, title="Survey", target=10):
    survey = Survey(company_id=company_id, title=title, status=SurveyStatus.ACTIVE,
                    reward_per_response=Decimal("20"), target_responses=target)
    db.add(survey)
    db.commit()
    return survey


def _response(db, survey_id, contributor_id, status, days_ago=0, submitted=True):
    moment = utcnow() - timedelta(days=days_ago)
    response = Response(survey_id=survey_id, contributor_id=contributor_id, status=status,
                        started_at=moment, submitted_at=moment if submitted else None)
    db.add(response)
    db.commit()
    return response


def _tx(db, user_id, type, amount, description="Transaction", days_ago=0):
    db.add(WalletTransaction(user_id=user_id, type=type, amount=Decimal(str(amount)),
                             description=description, created_at=utcnow() - timedelta(days=days_ago)))
    db.commit()


# ---------- analytics ----------


def test_analytics_figures(client, db, make_account):
    maker = make_account("maker")
    other_maker = make_account("maker")
    people = [make_account("contributor") for _ in range(6)]
    main = _survey(db, maker.id, "Main", target=4)
    side = _survey(db, maker.id, "Side", target=None)
    foreign = _survey(db, other_maker.id, "Not mine")

    _response(db, main.id, people[0].id, ResponseStatus.APPROVED)
    _response(db, main.id, people[1].id, ResponseStatus.APPROVED, days_ago=3)
    _response(db, main.id, people[2].id, ResponseStatus.REJECTED, days_ago=5)
    _response(db, main.id, people[3].id, ResponseStatus.SUBMITTED, days_ago=20)  # outside 7 days
    _response(db, side.id, people[0].id, ResponseStatus.FLAGGED, days_ago=1)
    _response(db, side.id, people[1].id, ResponseStatus.IN_PROGRESS, submitted=False)
    _response(db, foreign.id, people[0].id, ResponseStatus.APPROVED)

    res = client.get(f"{API}/company/analytics?days=7", headers=maker.headers)
    assert res.status_code == 200, res.text
    a = res.json()
    assert a["days"] == 7
    assert a["responses_received"] == 4
    assert a["approved"] == 2 and a["rejected"] == 1
    assert a["approval_rate"] == 66.7
    assert a["started"] == 5 and a["completion_rate"] == 80.0
    assert a["series_unit"] == "day" and len(a["series"]) == 7
    assert sum(p["responses"] for p in a["series"]) == 4
    assert a["series"][-1]["start"] == utcnow().date().isoformat()
    assert a["series"][-1]["responses"] == 1
    top = a["top_surveys"]
    assert [s["title"] for s in top] == ["Main", "Side"]
    assert top[0]["responses"] == 3 and top[0]["approved_total"] == 2 and top[0]["target_percent"] == 50.0
    assert top[1]["target_percent"] is None

    a = client.get(f"{API}/company/analytics?days=30", headers=maker.headers).json()
    assert a["responses_received"] == 5
    assert a["series_unit"] == "week" and len(a["series"]) == 5
    a = client.get(f"{API}/company/analytics?days=365", headers=maker.headers).json()
    assert a["series_unit"] == "month" and len(a["series"]) == 13
    assert len(client.get(f"{API}/company/analytics?days=90", headers=maker.headers).json()["series"]) == 13


def test_analytics_empty_and_validation(client, maker, contributor):
    res = client.get(f"{API}/company/analytics", headers=maker.headers)
    assert res.status_code == 200
    a = res.json()
    assert a["days"] == 30 and a["responses_received"] == 0
    assert a["approval_rate"] is None and a["completion_rate"] is None
    assert a["top_surveys"] == []
    assert client.get(f"{API}/company/analytics?days=14", headers=maker.headers).status_code == 400
    assert client.get(f"{API}/company/analytics", headers=contributor.headers).status_code == 403


# ---------- activity ----------


def test_streak_rule():
    today = date(2026, 12, 13)
    day = lambda n: today - timedelta(days=n)  # noqa: E731
    assert streak_from_days(set(), today) == 0
    assert streak_from_days({day(0), day(1), day(2), day(4)}, today) == 3
    assert streak_from_days({day(1), day(2)}, today) == 2  # nothing yet today still counts
    assert streak_from_days({day(2), day(3)}, today) == 0  # missed yesterday


def test_my_activity(client, db, make_account):
    maker = make_account("maker")
    me = make_account("contributor")
    surveys = [_survey(db, maker.id, f"S{i}") for i in range(5)]
    _response(db, surveys[0].id, me.id, ResponseStatus.APPROVED, days_ago=0)
    _response(db, surveys[1].id, me.id, ResponseStatus.SUBMITTED, days_ago=1)
    _response(db, surveys[2].id, me.id, ResponseStatus.REJECTED, days_ago=2)
    _response(db, surveys[3].id, me.id, ResponseStatus.SUBMITTED, days_ago=4)
    _response(db, surveys[4].id, me.id, ResponseStatus.IN_PROGRESS, submitted=False)
    _tx(db, me.id, TransactionType.SURVEY_REWARD, 20, 'Reward for "S0"')
    _tx(db, me.id, TransactionType.BONUS, 50, "Streak bonus", days_ago=1)
    _tx(db, me.id, TransactionType.REFUND, 5, "Refund", days_ago=1)
    _tx(db, me.id, TransactionType.VOUCHER, -10, "Voucher", days_ago=2)

    res = client.get(f"{API}/my/activity", headers=me.headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["stats"] == {"surveys_taken": 4, "total_earned": 70.0, "current_streak": 3}
    timeline = body["timeline"]
    assert [g["date"] for g in timeline] == sorted([g["date"] for g in timeline], reverse=True)
    assert timeline[0]["date"] == utcnow().date().isoformat()
    kinds = [item["kind"] for g in timeline for item in g["items"]]
    assert kinds.count("survey_completed") == 4
    assert "voucher" in kinds and "bonus" in kinds
    voucher = next(i for g in timeline for i in g["items"] if i["kind"] == "voucher")
    assert voucher["amount"] == -10.0
    completed = next(i for i in timeline[0]["items"] if i["kind"] == "survey_completed")
    assert completed["title"] == 'Completed "S0"' and completed["amount"] is None

    limited = client.get(f"{API}/my/activity?limit=2", headers=me.headers).json()
    assert sum(len(g["items"]) for g in limited["timeline"]) == 2


def test_my_activity_role_and_timezone(client, maker, contributor):
    assert client.get(f"{API}/my/activity", headers=maker.headers).status_code == 403
    res = client.get(f"{API}/my/activity?tz_offset_minutes=330", headers=contributor.headers)
    assert res.status_code == 200
    assert res.json() == {"stats": {"surveys_taken": 0, "total_earned": 0.0, "current_streak": 0}, "timeline": []}
    assert client.get(f"{API}/my/activity?tz_offset_minutes=5000", headers=contributor.headers).status_code == 422


# ---------- leaderboard ----------


def test_short_name():
    assert short_name("Sarah Mathew") == "Sarah M."
    assert short_name("Jane van der berg") == "Jane B."
    assert short_name("Cher") == "Cher"
    assert short_name("  ") == "Anonymous"


def test_leaderboard(client, db, make_account):
    # Huge amounts so these accounts are the top of the shared test database.
    top = make_account("contributor", "Zed Top")
    tied_a = make_account("contributor", "Amy Tied")
    tied_b = make_account("contributor", "Bob Tied")
    me = make_account("contributor", "Jane Doe")
    _tx(db, top.id, TransactionType.SURVEY_REWARD, 900000)
    _tx(db, top.id, TransactionType.BONUS, 50000)
    _tx(db, tied_a.id, TransactionType.SURVEY_REWARD, 800000)
    _tx(db, tied_b.id, TransactionType.SURVEY_REWARD, 800000)
    _tx(db, me.id, TransactionType.SURVEY_REWARD, 700000)
    _tx(db, me.id, TransactionType.REFUND, 999999)  # refunds aren't earnings
    _tx(db, me.id, TransactionType.WITHDRAWAL, -100)  # spending doesn't lower earnings

    res = client.get(f"{API}/leaderboard", headers=me.headers)
    assert res.status_code == 200, res.text
    body = res.json()
    entries = body["entries"]
    assert len(entries) <= 10
    assert entries[0] == {"rank": 1, "name": "Zed T.", "total_earned": 950000.0, "is_me": False}
    assert [e["rank"] for e in entries[1:3]] == [2, 2]
    assert entries[3] == {"rank": 4, "name": "Jane D.", "total_earned": 700000.0, "is_me": True}
    assert body["me"] == entries[3]


def test_leaderboard_me_outside_top_and_maker(client, make_account):
    newcomer = make_account("contributor", "New Comer")
    body = client.get(f"{API}/leaderboard", headers=newcomer.headers).json()
    assert body["me"]["total_earned"] == 0.0 and body["me"]["is_me"] is True
    assert body["me"]["rank"] >= 1
    assert not any(e["is_me"] for e in body["entries"])

    maker = make_account("maker")
    body = client.get(f"{API}/leaderboard", headers=maker.headers).json()
    assert body["me"] is None
    assert client.get(f"{API}/leaderboard").status_code == 401
