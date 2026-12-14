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


def _emailed_code(capsys) -> str:
    """With no SMTP configured, the email is printed; read the code from it."""
    out = capsys.readouterr().out
    return re.findall(r"reset code is: (\d{6})", out)[-1]


def test_forgot_and_reset_password(client, contributor, capsys):
    res = client.post(f"{API}/forgot-password", json={"email": contributor.email})
    assert res.status_code == 200
    code = _emailed_code(capsys)

    # Unknown emails get the same answer and no email.
    other = client.post(f"{API}/forgot-password", json={"email": "nobody@example.com"})
    assert other.json() == res.json()
    assert "reset code is" not in capsys.readouterr().out

    bad_format = client.post(f"{API}/reset-password",
                             json={"email": contributor.email, "code": "12ab", "new_password": "Reset12345"})
    assert bad_format.status_code == 400 and "6-digit" in bad_format.json()["detail"]

    ok = client.post(f"{API}/reset-password",
                     json={"email": contributor.email, "code": code, "new_password": "Reset12345"})
    assert ok.status_code == 200, ok.text
    again = client.post(f"{API}/reset-password",
                        json={"email": contributor.email, "code": code, "new_password": "Another123"})
    assert again.status_code == 400
    assert client.post(f"{API}/login", json={"email": contributor.email, "password": "Reset12345"}).status_code == 200


def test_reset_code_locks_after_wrong_attempts(client, make_account, capsys):
    account = make_account()
    client.post(f"{API}/forgot-password", json={"email": account.email})
    code = _emailed_code(capsys)
    wrong = "000000" if code != "000000" else "111111"
    for attempt in range(1, 6):
        res = client.post(f"{API}/reset-password",
                          json={"email": account.email, "code": wrong, "new_password": "Reset12345"})
        assert res.status_code == 400
    assert "Too many" in res.json()["detail"]
    # Even the right code no longer works.
    res = client.post(f"{API}/reset-password",
                      json={"email": account.email, "code": code, "new_password": "Reset12345"})
    assert res.status_code == 400


def test_new_code_replaces_old_and_resend_is_throttled(client, make_account, capsys, db):
    from datetime import timedelta

    from app.models import PasswordResetToken

    account = make_account()
    client.post(f"{API}/forgot-password", json={"email": account.email})
    first = _emailed_code(capsys)
    client.post(f"{API}/forgot-password", json={"email": account.email})
    assert "reset code is" not in capsys.readouterr().out  # within 60 seconds: no second email

    # Pretend the first code was sent 2 minutes ago, then ask again.
    db.expire_all()
    for token in db.scalars(select(PasswordResetToken).where(PasswordResetToken.user_id == account.id)):
        token.created_at = token.created_at - timedelta(minutes=2)
    db.commit()
    client.post(f"{API}/forgot-password", json={"email": account.email})
    second = _emailed_code(capsys)

    if first != second:
        old = client.post(f"{API}/reset-password",
                          json={"email": account.email, "code": first, "new_password": "Reset12345"})
        assert old.status_code == 400
    new = client.post(f"{API}/reset-password",
                      json={"email": account.email, "code": second, "new_password": "Reset12345"})
    assert new.status_code == 200, new.text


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


def test_reset_code_is_sent_over_smtp_when_configured(client, make_account, monkeypatch):
    """With SMTP settings, the code goes out through smtplib (a fake server here)."""
    import smtplib

    from app.config import get_settings

    sent = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout=None):
            sent["server"] = (host, port)

        def starttls(self, context=None):
            sent["tls"] = True

        def login(self, user, password):
            sent["login"] = (user, password)

        def send_message(self, message):
            sent["message"] = message

        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

    settings = get_settings()
    monkeypatch.setattr(settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(settings, "smtp_user", "bloom@example.com")
    monkeypatch.setattr(settings, "smtp_password", "app-password")
    monkeypatch.setattr(smtplib, "SMTP", FakeSMTP)

    account = make_account()
    client.post(f"{API}/forgot-password", json={"email": account.email})

    assert sent["server"] == ("smtp.example.com", 587)
    assert sent["tls"] and sent["login"] == ("bloom@example.com", "app-password")
    message = sent["message"]
    assert message["To"] == account.email and message["From"] == "bloom@example.com"
    code = re.search(r"reset code is: (\d{6})", message.get_content()).group(1)
    ok = client.post(f"{API}/reset-password",
                     json={"email": account.email, "code": code, "new_password": "ViaEmail123"})
    assert ok.status_code == 200, ok.text
