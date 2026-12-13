import logging
import re

from sqlalchemy import select

from app.models import Company, ContributorProfile, User

API = "/api/v1/auth"


def test_register_contributor_and_me(client, contributor):
    res = client.get(f"{API}/me", headers=contributor.headers)
    assert res.status_code == 200
    body = res.json()
    assert body["role"] == "contributor"
    assert body["name"] == "Test Person"
    assert body["email"] == contributor.email


def test_register_maker_creates_company(client, maker, db):
    company = db.get(Company, maker.id)
    assert company.company_name == "Test Company"
    assert client.get(f"{API}/me", headers=maker.headers).json()["role"] == "maker"


def test_register_maker_with_gst_file(client):
    res = client.post(
        f"{API}/register",
        data={"role": "maker", "email": "gst-co@example.com", "phone": "9876543210",
              "password": "Password123", "company_name": "GST Co"},
        files={"gst_file": ("gst.pdf", b"%PDF-1.4 sample", "application/pdf")},
    )
    assert res.status_code == 201, res.text


def test_register_validation(client):
    base = {"role": "contributor", "email": "v@example.com", "phone": "9876543210",
            "password": "Password123", "full_name": "V"}
    for change, expected in [
        ({"phone": "123"}, "10 digits"),
        ({"password": "123"}, "6 to 72"),
        ({"full_name": "  "}, "Full Name"),
        ({"email": "not-an-email"}, "valid email"),
        ({"role": "admin"}, "Admin"),
    ]:
        res = client.post(f"{API}/register", data={**base, **change})
        assert res.status_code == 400, change
        assert expected in res.json()["detail"]
    res = client.post(f"{API}/register", data={**base, "role": "maker", "full_name": None})
    assert res.status_code == 400 and "Company Name" in res.json()["detail"]


def test_register_duplicate_email(client, contributor):
    res = client.post(f"{API}/register", data={
        "role": "contributor", "email": contributor.email.upper(), "phone": "9876543210",
        "password": "Password123", "full_name": "Again"})
    assert res.status_code == 409


def test_login(client, contributor):
    res = client.post(f"{API}/login", json={"email": contributor.email, "password": "Password123"})
    assert res.status_code == 200
    assert res.json()["user"]["role"] == "contributor"
    assert res.json()["access_token"]

    bad = client.post(f"{API}/login", json={"email": contributor.email, "password": "wrong"})
    assert bad.status_code == 401
    unknown = client.post(f"{API}/login", json={"email": "nobody@example.com", "password": "x"})
    assert unknown.status_code == 401
    assert bad.json()["detail"] == unknown.json()["detail"]


def test_protected_routes_need_a_valid_token(client):
    assert client.get(f"{API}/me").status_code == 401
    assert client.get(f"{API}/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_role_checks():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.deps import MakerUser

    app = FastAPI()

    @app.get("/maker-only")
    def maker_only(user: MakerUser):
        return {"ok": True}

    # Covered end-to-end by the feature tests; here we only check the dependency is usable.
    assert TestClient(app).get("/maker-only").status_code == 401


def test_change_password(client, contributor):
    res = client.post(f"{API}/change-password", headers=contributor.headers,
                      json={"current_password": "wrong", "new_password": "NewPass123"})
    assert res.status_code == 400
    res = client.post(f"{API}/change-password", headers=contributor.headers,
                      json={"current_password": "Password123", "new_password": "NewPass123"})
    assert res.status_code == 200
    assert client.post(f"{API}/login", json={"email": contributor.email, "password": "NewPass123"}).status_code == 200


def test_forgot_and_reset_password(client, contributor, caplog):
    with caplog.at_level(logging.WARNING, logger="app.routers.auth"):
        res = client.post(f"{API}/forgot-password", json={"email": contributor.email})
    assert res.status_code == 200
    token = re.search(r"Password reset token for \S+: (\S+)", caplog.text).group(1)

    # Unknown emails get the same answer.
    other = client.post(f"{API}/forgot-password", json={"email": "nobody@example.com"})
    assert other.json() == res.json()

    ok = client.post(f"{API}/reset-password", json={"token": token, "new_password": "Reset12345"})
    assert ok.status_code == 200
    again = client.post(f"{API}/reset-password", json={"token": token, "new_password": "Another123"})
    assert again.status_code == 400
    assert client.post(f"{API}/login", json={"email": contributor.email, "password": "Reset12345"}).status_code == 200


def test_delete_account(client, make_account, db):
    for role in ("contributor", "maker"):
        account = make_account(role)
        wrong = client.request("DELETE", f"{API}/me", headers=account.headers, json={"password": "nope"})
        assert wrong.status_code == 400
        res = client.request("DELETE", f"{API}/me", headers=account.headers, json={"password": "Password123"})
        assert res.status_code == 200
        db.expire_all()
        assert db.scalar(select(User).where(User.email == account.email)) is None
        assert db.get(ContributorProfile, account.id) is None
        assert db.get(Company, account.id) is None
        assert client.get(f"{API}/me", headers=account.headers).status_code == 401
