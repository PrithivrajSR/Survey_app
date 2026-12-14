"""Company alert rules, and admins processing withdrawals."""

import uuid
from datetime import timedelta
from decimal import Decimal

from sqlalchemy import select

from app.models import (
    ContributorProfile,
    Notification,
    Question,
    QuestionType,
    Survey,
    SurveyStatus,
    User,
    UserRole,
)
from app.schemas.common import utcnow
from app.security import create_access_token, hash_password

API = "/api/v1"


def _survey(db, maker_id, target=10, ends_in_days=30) -> Survey:
    survey = Survey(
        company_id=maker_id, title=f"Alert Survey {uuid.uuid4().hex[:6]}", status=SurveyStatus.ACTIVE,
        reward_per_response=Decimal("10"), target_responses=target, estimated_minutes=1,
        published_at=utcnow(), ends_at=utcnow() + timedelta(days=ends_in_days),
    )
    survey.questions.append(Question(position=1, type=QuestionType.TEXT, text="Anything?", is_required=False))
    db.add(survey)
    db.commit()
    return survey


def _titles(db, user_id) -> list[str]:
    db.expire_all()
    return list(db.scalars(select(Notification.title).where(Notification.user_id == user_id)
                           .order_by(Notification.id)))


def _approve_one(client, maker, contributor, survey_id):
    response_id = client.post(f"{API}/surveys/{survey_id}/start", headers=contributor.headers).json()["id"]
    client.post(f"{API}/my/responses/{response_id}/submit", headers=contributor.headers)
    res = client.post(f"{API}/company/responses/{response_id}/approve", headers=maker.headers, json={})
    assert res.status_code == 200, res.text


def _add_rule(client, maker, rule_type, threshold):
    res = client.post(f"{API}/company/alert-rules", headers=maker.headers,
                      json={"rule_type": rule_type, "threshold": threshold})
    assert res.status_code in (200, 201), res.text


# ---------- alert rules ----------

def test_response_rules_fire_once(client, db, make_account):
    maker = make_account("maker")
    client.put(f"{API}/company/preferences", headers=maker.headers,
               json={"notification_prefs": {"responseTarget": False}})  # only the custom rules
    _add_rule(client, maker, "response_percent", 20)   # 20% of 10 = 2 approved
    _add_rule(client, maker, "valid_responses", 3)
    survey = _survey(db, maker.id, target=10)

    _approve_one(client, maker, make_account(), survey.id)
    assert _titles(db, maker.id) == []
    _approve_one(client, maker, make_account(), survey.id)
    assert _titles(db, maker.id) == ["Alert: 20% of responses reached"]
    _approve_one(client, maker, make_account(), survey.id)
    _approve_one(client, maker, make_account(), survey.id)
    assert _titles(db, maker.id) == ["Alert: 20% of responses reached", "Alert: 3 valid responses reached"]


def test_deadline_rule_fires_when_company_looks(client, db, make_account):
    maker = make_account("maker")
    _add_rule(client, maker, "deadline_days", 2)
    soon = _survey(db, maker.id, ends_in_days=1)
    _survey(db, maker.id, ends_in_days=10)  # not yet

    notes = client.get(f"{API}/notifications", headers=maker.headers).json()
    assert [n["title"] for n in notes] == ["Alert: survey ending soon"]
    assert soon.title in notes[0]["message"]

    # Looking again doesn't repeat it.
    client.get(f"{API}/company/dashboard", headers=maker.headers)
    client.get(f"{API}/notifications/unread-count", headers=maker.headers)
    assert _titles(db, maker.id) == ["Alert: survey ending soon"]


def test_rules_belong_to_their_company(client, db, make_account):
    maker, other = make_account("maker"), make_account("maker")
    _add_rule(client, other, "valid_responses", 1)
    survey = _survey(db, maker.id)
    _approve_one(client, maker, make_account(), survey.id)
    assert not any(t.startswith("Alert:") for t in _titles(db, other.id))


# ---------- admin withdrawals ----------

def _admin_headers(db) -> dict:
    admin = User(email=f"admin-{uuid.uuid4().hex[:8]}@example.com", role=UserRole.ADMIN,
                 password_hash=hash_password("AdminPass123"))
    db.add(admin)
    db.commit()
    return {"Authorization": f"Bearer {create_access_token(admin.id, 'admin')}"}


def _fund(db, account, amount="500"):
    from app.models import TransactionType
    from app.services import wallet

    wallet.credit(db, account.id, Decimal(amount), TransactionType.BONUS, "Test money")
    db.commit()


def _withdraw(client, account, amount=150):
    res = client.post(f"{API}/my/wallet/withdraw", headers=account.headers,
                      json={"amount": amount, "upi_id": "test@okbank"})
    assert res.status_code in (200, 201), res.text
    return res.json()["id"]


def test_admin_marks_withdrawal_paid(client, db, contributor):
    admin = _admin_headers(db)
    _fund(db, contributor)
    withdrawal_id = _withdraw(client, contributor)

    listed = client.get(f"{API}/admin/withdrawals", headers=admin, params={"status": "requested"}).json()
    assert withdrawal_id in [w["id"] for w in listed]

    res = client.post(f"{API}/admin/withdrawals/{withdrawal_id}/paid", headers=admin)
    assert res.status_code == 200 and res.json()["status"] == "paid"
    assert client.post(f"{API}/admin/withdrawals/{withdrawal_id}/paid", headers=admin).status_code == 409

    wallet = client.get(f"{API}/my/wallet", headers=contributor.headers).json()
    assert wallet["balance"] == 350.0
    assert wallet["withdrawals"][0]["status"] == "paid"
    assert "Withdrawal Sent" in _titles(db, contributor.id)


def test_admin_marks_withdrawal_failed_and_refunds(client, db, contributor):
    admin = _admin_headers(db)
    _fund(db, contributor)
    withdrawal_id = _withdraw(client, contributor, 200)
    assert client.get(f"{API}/my/wallet", headers=contributor.headers).json()["balance"] == 300.0

    res = client.post(f"{API}/admin/withdrawals/{withdrawal_id}/failed", headers=admin,
                      json={"reason": "UPI ID not found"})
    assert res.status_code == 200 and res.json()["status"] == "failed"

    wallet = client.get(f"{API}/my/wallet", headers=contributor.headers).json()
    assert wallet["balance"] == 500.0  # refunded
    assert wallet["transactions"][0]["type"] == "refund"
    db.expire_all()
    assert db.get(ContributorProfile, contributor.id).wallet_balance == Decimal("500.00")
    assert "Withdrawal Failed" in _titles(db, contributor.id)
    assert client.post(f"{API}/admin/withdrawals/{withdrawal_id}/failed", headers=admin, json={}).status_code == 409


def test_only_admins_process_withdrawals(client, contributor, maker):
    for headers in (contributor.headers, maker.headers):
        assert client.get(f"{API}/admin/withdrawals", headers=headers).status_code == 403
        assert client.post(f"{API}/admin/withdrawals/1/paid", headers=headers).status_code == 403
    assert client.get(f"{API}/admin/withdrawals").status_code == 401
