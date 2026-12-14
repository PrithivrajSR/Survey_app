"""The whole journey across phases 2-6, using only the API (as the app does).

Each feature has its own tests; this one checks the pieces fit together.
"""

from datetime import timedelta

from app.models import Category, Response
from app.schemas.common import utcnow

API = "/api/v1"


def _take_survey(client, account, survey_id, answers_for):
    survey = client.get(f"{API}/surveys/{survey_id}", headers=account.headers).json()
    started = client.post(f"{API}/surveys/{survey_id}/start", headers=account.headers)
    assert started.status_code in (200, 201), started.text
    response_id = started.json()["id"]
    answers = [answers_for(q) for q in survey["questions"]]
    saved = client.put(f"{API}/my/responses/{response_id}/answers", headers=account.headers,
                       json={"answers": answers})
    assert saved.status_code == 200, saved.text
    return response_id


def test_full_journey(client, db, make_account):
    maker = make_account("maker", "Journey Foods")
    fast = make_account("contributor", "Fast Freddie")
    careful = make_account("contributor", "Careful Carol")

    # --- Phase 3: the company creates and publishes a survey ---
    snacks = Category(name="Journey Snacks", icon="🍪")
    db.add(snacks)
    db.commit()
    created = client.post(f"{API}/company/surveys", headers=maker.headers, json={
        "title": "Journey Snack Survey",
        "category_id": snacks.id,
        "reward_per_response": 25,
        "target_responses": 2,
        "estimated_minutes": 4,
        "questions": [
            {"type": "single", "text": "Favourite snack?", "options": [{"text": "Chips"}, {"text": "Fruit"}]},
            {"type": "rating", "text": "Rate our snacks"},
            {"type": "text", "text": "Any ideas?"},
        ],
    })
    assert created.status_code == 201, created.text
    survey_id = created.json()["id"]
    published = client.post(f"{API}/company/surveys/{survey_id}/publish", headers=maker.headers)
    assert published.status_code == 200, published.text

    # --- Phase 4: contributors find it and take it ---
    listed = client.get(f"{API}/surveys", headers=fast.headers, params={"q": "Journey Snack"}).json()
    assert [s["id"] for s in listed] == [survey_id]

    def answer(q):
        if q["type"] == "single":
            return {"question_id": q["id"], "option_ids": [q["options"][0]["id"]]}
        if q["type"] == "rating":
            return {"question_id": q["id"], "rating": 4}
        return {"question_id": q["id"], "text": "More healthy options please."}

    # Freddie submits instantly, so the server flags it automatically.
    fast_response = _take_survey(client, fast, survey_id, answer)
    submitted = client.post(f"{API}/my/responses/{fast_response}/submit", headers=fast.headers)
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["status"] == "flagged"

    # Carol takes her time (we move her start time back).
    careful_response = _take_survey(client, careful, survey_id, answer)
    record = db.get(Response, careful_response)
    record.started_at = utcnow() - timedelta(minutes=5)
    db.commit()
    submitted = client.post(f"{API}/my/responses/{careful_response}/submit", headers=careful.headers)
    assert submitted.json()["status"] == "submitted"

    # The contributor never sees why the automatic check flagged them.
    mine = client.get(f"{API}/my/responses", headers=fast.headers).json()
    assert mine[0]["review_feedback"] is None

    # --- Phase 5: the company reviews; the company sees the flag reason ---
    to_review = client.get(f"{API}/company/responses", headers=maker.headers,
                           params={"survey_id": survey_id}).json()
    assert {r["status"] for r in to_review} == {"flagged", "submitted"}
    detail = client.get(f"{API}/company/responses/{fast_response}", headers=maker.headers).json()
    assert detail["review_feedback"].startswith("Automatically flagged")

    for response_id in (fast_response, careful_response):
        res = client.post(f"{API}/company/responses/{response_id}/approve", headers=maker.headers, json={})
        assert res.status_code == 200, res.text

    # Both are paid once; the survey hit its target of 2 and closed.
    for person in (fast, careful):
        wallet = client.get(f"{API}/my/wallet", headers=person.headers).json()
        assert wallet["balance"] == 25.0
    mine = client.get(f"{API}/my/responses", headers=fast.headers).json()
    assert mine[0]["reward_status"] == "credited"
    assert mine[0]["review_feedback"] is None  # approval cleared the automatic reason
    survey = client.get(f"{API}/company/surveys/{survey_id}", headers=maker.headers).json()
    assert survey["status"] == "closed"
    assert client.get(f"{API}/surveys", headers=make_account().headers,
                      params={"q": "Journey Snack"}).json() == []

    # Carol withdraws... too little for the ₹100 minimum.
    res = client.post(f"{API}/my/wallet/withdraw", headers=careful.headers,
                      json={"amount": 25, "upi_id": "carol@okbank"})
    assert res.status_code == 400

    # --- Phase 6: notifications, activity, analytics, dashboard ---
    notes = client.get(f"{API}/notifications", headers=careful.headers).json()
    assert {n["type"] for n in notes} >= {"completion", "reward"}
    activity = client.get(f"{API}/my/activity", headers=careful.headers).json()
    assert activity["stats"]["surveys_taken"] == 1
    assert activity["stats"]["total_earned"] == 25.0

    analytics = client.get(f"{API}/company/analytics", headers=maker.headers, params={"days": 7})
    assert analytics.status_code == 200, analytics.text
    dashboard = client.get(f"{API}/company/dashboard", headers=maker.headers)
    assert dashboard.status_code == 200, dashboard.text
