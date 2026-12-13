"""Phase 5: the contributor's responses, wallet, withdrawals and vouchers."""

import uuid
from decimal import Decimal

from sqlalchemy import select

from app.models import (
    ContributorProfile,
    ResponseStatus,
    TransactionType,
    Voucher,
    VoucherRedemption,
    WalletTransaction,
    Withdrawal,
)
from app.services import wallet
from tests.test_reviews import balance, make_response, make_survey

API = "/api/v1"


def fund(db, user_id: int, amount: str) -> None:
    wallet.credit(db, user_id, Decimal(amount), TransactionType.BONUS, "Test bonus")
    db.commit()


def test_my_responses(client, db, maker, contributor):
    approved = make_response(db, make_survey(db, maker.id, "S1"), contributor.id, ResponseStatus.SUBMITTED)
    rejected = make_response(db, make_survey(db, maker.id, "S2"), contributor.id, ResponseStatus.SUBMITTED)
    pending = make_response(db, make_survey(db, maker.id, "S3", reward="15"), contributor.id,
                            ResponseStatus.UNDER_REVIEW)
    make_response(db, make_survey(db, maker.id, "S4"), contributor.id, ResponseStatus.IN_PROGRESS)
    client.post(f"{API}/company/responses/{approved.id}/approve", headers=maker.headers)
    client.post(f"{API}/company/responses/{rejected.id}/reject", json={"feedback": "Duplicate"},
                headers=maker.headers)

    res = client.get(f"{API}/my/responses", headers=contributor.headers)
    assert res.status_code == 200
    by_id = {r["id"]: r for r in res.json()}
    assert set(by_id) == {approved.id, rejected.id, pending.id}
    assert by_id[approved.id]["reward_status"] == "credited"
    assert by_id[rejected.id]["reward_status"] == "not_eligible"
    assert by_id[rejected.id]["review_feedback"] == "Duplicate"
    assert by_id[pending.id]["reward_status"] == "pending"
    assert by_id[pending.id]["reward_amount"] == 15.0
    assert by_id[pending.id]["survey_title"] == "S3"

    res = client.get(f"{API}/my/responses?status=approved", headers=contributor.headers)
    assert [r["id"] for r in res.json()] == [approved.id]


def test_wallet(client, db, maker, contributor):
    response = make_response(db, make_survey(db, maker.id), contributor.id)
    client.post(f"{API}/company/responses/{response.id}/approve", headers=maker.headers)
    fund(db, contributor.id, "100")

    res = client.get(f"{API}/my/wallet", headers=contributor.headers)
    assert res.status_code == 200
    body = res.json()
    assert body["balance"] == 120.0
    assert body["total_earned"] == 120.0
    assert body["surveys_rewarded"] == 1
    assert [t["type"] for t in body["transactions"]] == ["bonus", "survey_reward"]  # newest first

    client.post(f"{API}/my/wallet/withdraw", json={"amount": 100, "upi_id": "asha@okaxis"},
                headers=contributor.headers)
    body = client.get(f"{API}/my/wallet", headers=contributor.headers).json()
    assert body["balance"] == 20.0
    assert body["total_earned"] == 120.0  # withdrawals don't reduce total earned
    assert body["transactions"][0]["type"] == "withdrawal"
    assert body["transactions"][0]["amount"] == -100.0
    assert len(client.get(f"{API}/my/wallet?limit=1", headers=contributor.headers).json()["transactions"]) == 1


def test_withdraw_rules(client, db, contributor):
    fund(db, contributor.id, "150")
    url = f"{API}/my/wallet/withdraw"
    h = contributor.headers
    assert client.post(url, json={"amount": 99.99, "upi_id": "a@okaxis"}, headers=h).status_code == 400
    assert client.post(url, json={"amount": 151, "upi_id": "asha@okaxis"}, headers=h).status_code == 400
    assert client.post(url, json={"amount": 100, "upi_id": "not-a-upi"}, headers=h).status_code == 400
    assert balance(db, contributor.id) == Decimal("150.00")

    res = client.post(url, json={"amount": 120, "upi_id": "asha@okaxis"}, headers=h)
    assert res.status_code == 201, res.text
    assert res.json()["status"] == "requested"
    assert res.json()["balance"] == 30.0
    assert balance(db, contributor.id) == Decimal("30.00")
    withdrawal = db.get(Withdrawal, res.json()["id"])
    assert withdrawal.amount == Decimal("120.00")
    ledger = db.scalar(select(WalletTransaction).where(
        WalletTransaction.reference_type == "withdrawal", WalletTransaction.reference_id == withdrawal.id))
    assert ledger.amount == Decimal("-120.00")

    # Second withdrawal would overdraw.
    assert client.post(url, json={"amount": 100, "upi_id": "asha@okaxis"}, headers=h).status_code == 400
    assert balance(db, contributor.id) == Decimal("30.00")


def test_balance_never_negative(db, contributor):
    fund(db, contributor.id, "50")
    try:
        wallet.debit(db, contributor.id, Decimal("50.01"), TransactionType.VOUCHER, "Too much")
        raise AssertionError("debit should have failed")
    except Exception as exc:  # HTTPException 400
        assert getattr(exc, "status_code", None) == 400
    db.rollback()
    assert balance(db, contributor.id) == Decimal("50.00")


def test_vouchers_and_redeem(client, db, contributor):
    active = Voucher(name=f"Test Voucher {uuid.uuid4().hex[:6]}", cost=Decimal("200"), icon="🎁")
    inactive = Voucher(name=f"Old Voucher {uuid.uuid4().hex[:6]}", cost=Decimal("50"), is_active=False)
    db.add_all([active, inactive])
    db.commit()
    h = contributor.headers

    ids = [v["id"] for v in client.get(f"{API}/vouchers", headers=h).json()]
    assert active.id in ids and inactive.id not in ids

    assert client.post(f"{API}/vouchers/{active.id}/redeem", headers=h).status_code == 400  # no balance
    assert client.post(f"{API}/vouchers/{inactive.id}/redeem", headers=h).status_code == 404

    fund(db, contributor.id, "250")
    res = client.post(f"{API}/vouchers/{active.id}/redeem", headers=h)
    assert res.status_code == 201, res.text
    assert res.json()["code"].startswith("BLOOM-")
    assert res.json()["balance"] == 50.0
    assert balance(db, contributor.id) == Decimal("50.00")
    assert db.get(VoucherRedemption, res.json()["id"]).voucher_id == active.id
    assert client.post(f"{API}/vouchers/{active.id}/redeem", headers=h).status_code == 400
    assert balance(db, contributor.id) == Decimal("50.00")


def test_ledger_matches_balance(client, db, maker, contributor):
    response = make_response(db, make_survey(db, maker.id, reward="125"), contributor.id)
    client.post(f"{API}/company/responses/{response.id}/approve", headers=maker.headers)
    client.post(f"{API}/my/wallet/withdraw", json={"amount": 100, "upi_id": "asha@okaxis"},
                headers=contributor.headers)
    db.expire_all()
    total = sum(t.amount for t in db.scalars(
        select(WalletTransaction).where(WalletTransaction.user_id == contributor.id)))
    assert total == db.get(ContributorProfile, contributor.id).wallet_balance == Decimal("25.00")


def test_role_checks(client, maker):
    body = {"amount": 100, "upi_id": "asha@okaxis"}
    for method, path in [("get", "/my/responses"), ("get", "/my/wallet"), ("get", "/vouchers"),
                         ("post", "/my/wallet/withdraw"), ("post", "/vouchers/1/redeem")]:
        kwargs = {"json": body} if method == "post" else {}
        res = getattr(client, method)(f"{API}{path}", headers=maker.headers, **kwargs)
        assert res.status_code == 403, (path, res.status_code)
        assert getattr(client, method)(f"{API}{path}", **kwargs).status_code == 401
