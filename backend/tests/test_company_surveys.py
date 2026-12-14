"""Phase 3: the maker's survey endpoints."""

import uuid
from datetime import timedelta

import pytest

from app.models import Category, Response, ResponseStatus, Survey, SurveyStatus
from app.schemas.common import utcnow
from app.services.surveys import close_expired_surveys

API = "/api/v1"

# Publishing needs a category; survey_body() uses this one unless a test overrides it.
DEFAULT_CATEGORY_ID = None


@pytest.fixture(autouse=True)
def _default_category(db):
    global DEFAULT_CATEGORY_ID
    if DEFAULT_CATEGORY_ID is None:
        cat = Category(name=f"Default {uuid.uuid4().hex[:8]}", icon="x")
        db.add(cat)
        db.commit()
        DEFAULT_CATEGORY_ID = cat.id


def survey_body(**overrides) -> dict:
    body = {
        "title": "Coffee habits",
        "description": "How you drink coffee",
        "reward_per_response": 20,
        "target_responses": 10,
        "estimated_minutes": 4,
        "draft_step": 2,
        "category_id": DEFAULT_CATEGORY_ID,
        "questions": [
            {"type": "single", "text": "How often?", "options": [{"text": "Daily"}, {"text": "Weekly"}]},
            {"type": "multiple", "text": "Which kinds?", "options": [{"text": "Latte"}, {"text": "Espresso"}, {"text": "Mocha"}]},
            {"type": "rating", "text": "Rate your coffee", "options": [{"text": "ignored"}]},
            {"type": "text", "text": "Anything else?", "is_required": False},
        ],
    }
    body.update(overrides)
    return body


def create(client, account, **overrides) -> dict:
    res = client.post(f"{API}/company/surveys", json=survey_body(**overrides), headers=account.headers)
    assert res.status_code == 201, res.text
    return res.json()


def publish(client, account, survey_id) -> dict:
    res = client.post(f"{API}/company/surveys/{survey_id}/publish", headers=account.headers)
    assert res.status_code == 200, res.text
    return res.json()


def add_response(db, survey_id, contributor_id, status=ResponseStatus.SUBMITTED):
    db.add(Response(survey_id=survey_id, contributor_id=contributor_id, status=status))
    db.commit()


@pytest.fixture
def category(db) -> Category:
    cat = Category(name=f"Cat {uuid.uuid4().hex[:8]}", icon="x")
    db.add(cat)
    db.commit()
    return cat


# ---------- create / read ----------

def test_create_draft_with_questions(client, maker, category):
    survey = create(client, maker, category_id=category.id)
    assert survey["status"] == "draft"
    assert survey["category_name"] == category.name
    assert survey["reward_per_response"] == 20.0
    assert survey["estimated_cost"] == 200.0
    assert survey["draft_step"] == 2
    assert survey["question_count"] == 4
    assert survey["response_count"] == 0
    types = [q["type"] for q in survey["questions"]]
    assert types == ["single", "multiple", "rating", "text"]
    assert [o["text"] for o in survey["questions"][1]["options"]] == ["Latte", "Espresso", "Mocha"]
    assert survey["questions"][2]["options"] == []  # options dropped for rating
    assert survey["questions"][3]["is_required"] is False
    assert [q["position"] for q in survey["questions"]] == [1, 2, 3, 4]


def test_create_minimal_draft(client, maker):
    res = client.post(f"{API}/company/surveys", json={"title": "Just a title"}, headers=maker.headers)
    assert res.status_code == 201
    body = res.json()
    assert body["questions"] == [] and body["reward_per_response"] is None and body["estimated_cost"] == 0


@pytest.mark.parametrize("override", [
    {"title": "   "},
    {"reward_per_response": -1},
    {"target_responses": 0},
    {"estimated_minutes": 0},
    {"category_id": 999999},
])
def test_create_rejects_bad_input(client, maker, override):
    res = client.post(f"{API}/company/surveys", json=survey_body(**override), headers=maker.headers)
    assert res.status_code == 400, res.text


def test_create_requires_title(client, maker):
    res = client.post(f"{API}/company/surveys", json={"description": "x"}, headers=maker.headers)
    assert res.status_code == 422


def test_get_survey(client, maker):
    survey = create(client, maker)
    res = client.get(f"{API}/company/surveys/{survey['id']}", headers=maker.headers)
    assert res.status_code == 200
    assert res.json()["title"] == "Coffee habits"
    assert len(res.json()["questions"]) == 4


# ---------- roles and ownership ----------

def test_contributor_gets_403_everywhere(client, maker, contributor):
    survey = create(client, maker)
    sid = survey["id"]
    h = contributor.headers
    calls = [
        client.get(f"{API}/company/dashboard", headers=h),
        client.get(f"{API}/company/surveys", headers=h),
        client.post(f"{API}/company/surveys", json=survey_body(), headers=h),
        client.get(f"{API}/company/surveys/{sid}", headers=h),
        client.put(f"{API}/company/surveys/{sid}", json=survey_body(), headers=h),
        client.delete(f"{API}/company/surveys/{sid}", headers=h),
        client.post(f"{API}/company/surveys/{sid}/publish", headers=h),
        client.post(f"{API}/company/surveys/{sid}/close", headers=h),
        client.post(f"{API}/company/surveys/{sid}/duplicate", headers=h),
        client.get(f"{API}/company/surveys/{sid}/share-link", headers=h),
    ]
    assert [r.status_code for r in calls] == [403] * len(calls)


def test_not_logged_in_gets_401(client):
    assert client.get(f"{API}/company/surveys").status_code == 401


def test_other_company_cannot_see_or_change(client, maker, make_account):
    other = make_account("maker", "Other Co")
    draft = create(client, maker)
    active = create(client, maker)
    publish(client, maker, active["id"])
    h = other.headers
    for sid in (draft["id"], active["id"]):
        calls = [
            client.get(f"{API}/company/surveys/{sid}", headers=h),
            client.put(f"{API}/company/surveys/{sid}", json=survey_body(), headers=h),
            client.delete(f"{API}/company/surveys/{sid}", headers=h),
            client.post(f"{API}/company/surveys/{sid}/publish", headers=h),
            client.post(f"{API}/company/surveys/{sid}/close", headers=h),
            client.post(f"{API}/company/surveys/{sid}/duplicate", headers=h),
            client.get(f"{API}/company/surveys/{sid}/share-link", headers=h),
        ]
        assert [r.status_code for r in calls] == [404] * len(calls)
    listed = client.get(f"{API}/company/surveys", headers=h).json()
    assert listed == []
    assert client.get(f"{API}/company/dashboard", headers=h).json()["counts"]["total"] == 0
    # Still intact for the owner.
    assert client.get(f"{API}/company/surveys/{active['id']}", headers=maker.headers).json()["status"] == "active"


def test_missing_survey_404(client, maker):
    assert client.get(f"{API}/company/surveys/999999", headers=maker.headers).status_code == 404


# ---------- update ----------

def test_update_replaces_fields_and_questions(client, maker):
    survey = create(client, maker)
    body = survey_body(
        title="Tea habits", description=None, reward_per_response=5, draft_step=3,
        questions=[{"type": "text", "text": "Why tea?"}],
    )
    res = client.put(f"{API}/company/surveys/{survey['id']}", json=body, headers=maker.headers)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["title"] == "Tea habits" and data["description"] is None
    assert data["reward_per_response"] == 5.0 and data["draft_step"] == 3
    assert [q["text"] for q in data["questions"]] == ["Why tea?"]


def test_update_only_while_draft(client, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    res = client.put(f"{API}/company/surveys/{survey['id']}", json=survey_body(), headers=maker.headers)
    assert res.status_code == 409


def test_update_validates(client, maker):
    survey = create(client, maker)
    res = client.put(f"{API}/company/surveys/{survey['id']}", json=survey_body(target_responses=-5), headers=maker.headers)
    assert res.status_code == 400


# ---------- list ----------

def test_list_filters_search_and_counts(client, db, maker, contributor, make_account):
    draft = create(client, maker, title="Draft about shoes")
    active = create(client, maker, title="Active about Shoes")
    publish(client, maker, active["id"])
    closed = create(client, maker, title="Closed about hats")
    publish(client, maker, closed["id"])
    client.post(f"{API}/company/surveys/{closed['id']}/close", headers=maker.headers)

    c2 = make_account("contributor")
    c3 = make_account("contributor")
    add_response(db, active["id"], contributor.id, ResponseStatus.APPROVED)
    add_response(db, active["id"], c2.id, ResponseStatus.FLAGGED)
    add_response(db, active["id"], c3.id, ResponseStatus.IN_PROGRESS)  # not counted

    def ids(query=""):
        res = client.get(f"{API}/company/surveys{query}", headers=maker.headers)
        assert res.status_code == 200, res.text
        return {s["id"]: s for s in res.json()}

    assert set(ids()) == {draft["id"], active["id"], closed["id"]}
    assert set(ids("?status=draft")) == {draft["id"]}
    assert set(ids("?status=active")) == {active["id"]}
    assert set(ids("?status=closed")) == {closed["id"]}
    assert set(ids("?q=shoes")) == {draft["id"], active["id"]}
    assert set(ids("?status=active&q=hats")) == set()

    row = ids("?status=active")[active["id"]]
    assert row["response_count"] == 2
    assert row["question_count"] == 4
    assert row["target_responses"] == 10 and row["reward_per_response"] == 20.0
    assert row["published_at"] and row["ends_at"]
    assert client.get(f"{API}/company/surveys?status=bogus", headers=maker.headers).status_code == 422


def test_list_closes_expired_surveys(client, db, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    row = db.get(Survey, survey["id"])
    row.ends_at = utcnow() - timedelta(minutes=1)
    db.commit()

    listed = client.get(f"{API}/company/surveys?status=active", headers=maker.headers).json()
    assert survey["id"] not in [s["id"] for s in listed]
    closed = client.get(f"{API}/company/surveys?status=closed", headers=maker.headers).json()
    match = [s for s in closed if s["id"] == survey["id"]]
    assert match and match[0]["closed_at"]


def test_close_expired_service_scoped_by_company(client, db, maker, make_account):
    other = make_account("maker")
    mine = create(client, maker)
    theirs = create(client, other)
    for account, s in ((maker, mine), (other, theirs)):
        publish(client, account, s["id"])
        db.get(Survey, s["id"]).ends_at = utcnow() - timedelta(days=1)
    db.commit()

    assert close_expired_surveys(db, company_id=maker.id) == 1
    db.commit()
    db.expire_all()
    assert db.get(Survey, mine["id"]).status == SurveyStatus.CLOSED
    assert db.get(Survey, theirs["id"]).status == SurveyStatus.ACTIVE
    assert close_expired_surveys(db) >= 1
    db.commit()
    db.expire_all()
    assert db.get(Survey, theirs["id"]).status == SurveyStatus.CLOSED


# ---------- publish ----------

def test_publish_sets_active_slug_and_defaults(client, maker):
    survey = create(client, maker, estimated_minutes=None)
    data = publish(client, maker, survey["id"])
    assert data["status"] == "active"
    assert data["published_at"] and data["share_slug"]
    assert data["estimated_minutes"] == 5
    assert data["draft_step"] is None
    # ends_at defaults to about 30 days ahead
    from datetime import datetime
    ends = datetime.fromisoformat(data["ends_at"].replace("Z", "+00:00")).replace(tzinfo=None)
    assert timedelta(days=29) < ends - utcnow() <= timedelta(days=30)


def test_publish_keeps_given_end_date(client, maker):
    ends = (utcnow() + timedelta(days=7)).replace(microsecond=0)
    survey = create(client, maker, ends_at=ends.isoformat() + "Z")
    data = publish(client, maker, survey["id"])
    assert data["ends_at"] == ends.isoformat() + "Z"


def test_share_slugs_are_unique(client, maker):
    slugs = {publish(client, maker, create(client, maker)["id"])["share_slug"] for _ in range(5)}
    assert len(slugs) == 5


@pytest.mark.parametrize("override", [
    {"questions": []},
    {"questions": [{"type": "text", "text": "  "}]},
    {"questions": [{"type": "single", "text": "Pick", "options": [{"text": "Only one"}]}]},
    {"questions": [{"type": "multiple", "text": "Pick", "options": [{"text": "A"}, {"text": " "}]}]},
    {"reward_per_response": None},
    {"target_responses": None},
    {"ends_at": "2020-01-01T00:00:00Z"},
])
def test_publish_validation(client, maker, override):
    survey = create(client, maker, **override)
    res = client.post(f"{API}/company/surveys/{survey['id']}/publish", headers=maker.headers)
    assert res.status_code == 400, res.text
    assert client.get(f"{API}/company/surveys/{survey['id']}", headers=maker.headers).json()["status"] == "draft"


def test_publish_with_zero_reward_allowed(client, maker):
    survey = create(client, maker, reward_per_response=0)
    assert publish(client, maker, survey["id"])["status"] == "active"


def test_publish_twice_conflicts(client, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    res = client.post(f"{API}/company/surveys/{survey['id']}/publish", headers=maker.headers)
    assert res.status_code == 409


# ---------- close ----------

def test_close_active(client, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    res = client.post(f"{API}/company/surveys/{survey['id']}/close", headers=maker.headers)
    assert res.status_code == 200
    assert res.json()["status"] == "closed" and res.json()["closed_at"]
    again = client.post(f"{API}/company/surveys/{survey['id']}/close", headers=maker.headers)
    assert again.status_code == 409


def test_close_draft_conflicts(client, maker):
    survey = create(client, maker)
    res = client.post(f"{API}/company/surveys/{survey['id']}/close", headers=maker.headers)
    assert res.status_code == 409


# ---------- duplicate ----------

def test_duplicate_copies_as_draft(client, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    res = client.post(f"{API}/company/surveys/{survey['id']}/duplicate", headers=maker.headers)
    assert res.status_code == 201
    copy = res.json()
    assert copy["id"] != survey["id"]
    assert copy["title"] == "Coffee habits (Copy)"
    assert copy["status"] == "draft" and copy["share_slug"] is None and copy["published_at"] is None
    assert copy["reward_per_response"] == 20.0 and copy["target_responses"] == 10
    original_q = [(q["type"], q["text"], [o["text"] for o in q["options"]]) for q in survey["questions"]]
    copy_q = [(q["type"], q["text"], [o["text"] for o in q["options"]]) for q in copy["questions"]]
    assert copy_q == original_q
    assert {q["id"] for q in copy["questions"]}.isdisjoint({q["id"] for q in survey["questions"]})


# ---------- delete ----------

def test_delete_draft(client, maker):
    survey = create(client, maker)
    res = client.delete(f"{API}/company/surveys/{survey['id']}", headers=maker.headers)
    assert res.status_code == 200
    assert client.get(f"{API}/company/surveys/{survey['id']}", headers=maker.headers).status_code == 404


def test_delete_active_without_responses(client, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    assert client.delete(f"{API}/company/surveys/{survey['id']}", headers=maker.headers).status_code == 200


def test_delete_with_responses_conflicts(client, db, maker, contributor):
    active = create(client, maker)
    publish(client, maker, active["id"])
    add_response(db, active["id"], contributor.id, ResponseStatus.IN_PROGRESS)
    assert client.delete(f"{API}/company/surveys/{active['id']}", headers=maker.headers).status_code == 409

    closed = create(client, maker)
    publish(client, maker, closed["id"])
    client.post(f"{API}/company/surveys/{closed['id']}/close", headers=maker.headers)
    add_response(db, closed["id"], contributor.id, ResponseStatus.APPROVED)
    assert client.delete(f"{API}/company/surveys/{closed['id']}", headers=maker.headers).status_code == 409


# ---------- share link ----------

def test_share_link(client, maker):
    survey = create(client, maker)
    assert client.get(f"{API}/company/surveys/{survey['id']}/share-link", headers=maker.headers).status_code == 409
    slug = publish(client, maker, survey["id"])["share_slug"]
    res = client.get(f"{API}/company/surveys/{survey['id']}/share-link", headers=maker.headers)
    assert res.status_code == 200
    assert res.json() == {"slug": slug, "url": f"https://bloomsurvey.app/s/{slug}"}


# ---------- dashboard ----------

def test_dashboard(client, db, maker, contributor, make_account):
    create(client, maker)  # draft: not in the cost
    active = create(client, maker, target_responses=10, reward_per_response=20)
    publish(client, maker, active["id"])
    closed = create(client, maker, target_responses=5, reward_per_response=10)
    publish(client, maker, closed["id"])
    client.post(f"{API}/company/surveys/{closed['id']}/close", headers=maker.headers)

    others = [make_account("contributor") for _ in range(3)]
    add_response(db, active["id"], contributor.id, ResponseStatus.SUBMITTED)
    add_response(db, active["id"], others[0].id, ResponseStatus.FLAGGED)
    add_response(db, active["id"], others[1].id, ResponseStatus.IN_PROGRESS)
    add_response(db, closed["id"], others[2].id, ResponseStatus.APPROVED)

    res = client.get(f"{API}/company/dashboard", headers=maker.headers)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["counts"] == {"draft": 1, "active": 1, "closed": 1, "total": 3}
    assert data["total_responses"] == 3
    assert data["awaiting_review"] == 2
    assert data["estimated_total_cost"] == 250.0
    assert data["rewards_paid"] == 10.0  # one approved response on the ₹10 survey
    assert len(data["active_surveys"]) == 1
    row = data["active_surveys"][0]
    assert row["id"] == active["id"] and row["response_count"] == 2 and row["target_responses"] == 10


def test_dashboard_closes_expired(client, db, maker):
    survey = create(client, maker)
    publish(client, maker, survey["id"])
    db.get(Survey, survey["id"]).ends_at = utcnow() - timedelta(seconds=5)
    db.commit()
    data = client.get(f"{API}/company/dashboard", headers=maker.headers).json()
    assert data["counts"]["active"] == 0 and data["counts"]["closed"] == 1


def test_publish_needs_a_category(client, maker):
    survey = create(client, maker, category_id=None)
    res = client.post(f"{API}/company/surveys/{survey['id']}/publish", headers=maker.headers)
    assert res.status_code == 400
    assert "category" in res.json()["detail"]
