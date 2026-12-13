"""Phase 6: profiles, uploads, preferences, alert rules, notifications, support tickets."""

from app.models import Notification, NotificationType
from app.uploads import UPLOAD_DIR

API = "/api/v1"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


def _upload_path(url: str):
    return UPLOAD_DIR / url[len("/uploads/"):]


# ---------- company profile ----------


def test_company_profile_get_and_update(client, maker):
    res = client.get(f"{API}/company/profile", headers=maker.headers)
    assert res.status_code == 200
    body = res.json()
    assert body["company_name"] == "Test Company"
    assert body["email"] == maker.email
    assert body["verification_status"] == "pending"

    res = client.put(f"{API}/company/profile", headers=maker.headers, json={
        "company_name": "  ABC Foods ", "industry": "Food", "phone": "98765 43210",
        "website": "https://abc.example", "address": "1 Food St", "bio": "We cook.",
        "email": "hacker@example.com", "verification_status": "verified",
    })
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["company_name"] == "ABC Foods"
    assert body["phone"] == "9876543210"
    assert body["industry"] == "Food"
    assert body["email"] == maker.email  # read-only
    assert body["verification_status"] == "pending"  # read-only

    # Fields left out stay as they were.
    res = client.put(f"{API}/company/profile", headers=maker.headers, json={"company_name": "ABC"})
    assert res.json()["industry"] == "Food"
    assert res.json()["website"] == "https://abc.example"


def test_company_profile_validation(client, maker):
    res = client.put(f"{API}/company/profile", headers=maker.headers, json={"company_name": "  "})
    assert res.status_code == 400
    res = client.put(f"{API}/company/profile", headers=maker.headers, json={"company_name": "X", "phone": "12345"})
    assert res.status_code == 400
    assert "10 digits" in res.json()["detail"]
    res = client.put(f"{API}/company/profile", headers=maker.headers, json={"industry": "Food"})
    assert res.status_code == 422


def test_company_profile_role_check(client, contributor):
    assert client.get(f"{API}/company/profile", headers=contributor.headers).status_code == 403
    assert client.get(f"{API}/company/profile").status_code == 401


def test_company_logo_upload_replaces_old_file(client, maker):
    res = client.post(f"{API}/company/profile/logo", headers=maker.headers,
                      files={"file": ("logo.png", PNG, "image/png")})
    assert res.status_code == 200, res.text
    first = res.json()["logo_url"]
    assert first.startswith("/uploads/logos/") and _upload_path(first).is_file()

    res = client.post(f"{API}/company/profile/logo", headers=maker.headers,
                      files={"file": ("logo2.png", PNG, "image/png")})
    second = res.json()["logo_url"]
    assert second != first
    assert _upload_path(second).is_file()
    assert not _upload_path(first).exists()
    _upload_path(second).unlink()


def test_logo_upload_rejects_non_images(client, maker, contributor):
    res = client.post(f"{API}/company/profile/logo", headers=maker.headers,
                      files={"file": ("doc.pdf", b"%PDF-1.4", "application/pdf")})
    assert res.status_code == 400
    res = client.post(f"{API}/company/profile/logo", headers=contributor.headers,
                      files={"file": ("logo.png", PNG, "image/png")})
    assert res.status_code == 403


# ---------- contributor profile ----------


def test_contributor_profile_get_and_update(client, contributor):
    res = client.get(f"{API}/me/profile", headers=contributor.headers)
    assert res.status_code == 200
    body = res.json()
    assert body["full_name"] == "Test Person"
    assert body["interests"] == []
    assert body["wallet_balance"] == 0

    res = client.put(f"{API}/me/profile", headers=contributor.headers, json={
        "full_name": "Jane Doe", "phone": "9123456789", "dob": "1999-04-02", "gender": "Female",
        "location": "Chennai", "education": "B.Tech", "occupation": "Engineer",
        "interests": ["Technology", " Food ", "Technology", ""],
        "wallet_balance": 9999, "email": "x@example.com",
    })
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["full_name"] == "Jane Doe"
    assert body["dob"] == "1999-04-02"
    assert body["interests"] == ["Technology", "Food"]
    assert body["wallet_balance"] == 0
    assert body["email"] == contributor.email

    res = client.put(f"{API}/me/profile", headers=contributor.headers, json={"full_name": "Jane D"})
    assert res.json()["location"] == "Chennai"


def test_contributor_profile_validation(client, contributor):
    h = contributor.headers
    assert client.put(f"{API}/me/profile", headers=h, json={"full_name": ""}).status_code == 400
    assert client.put(f"{API}/me/profile", headers=h, json={"full_name": "A", "phone": "abc"}).status_code == 400
    assert client.put(f"{API}/me/profile", headers=h, json={"full_name": "A", "dob": "2999-01-01"}).status_code == 400
    assert client.put(f"{API}/me/profile", headers=h,
                      json={"full_name": "A", "interests": [str(i) for i in range(21)]}).status_code == 422


def test_contributor_profile_role_check(client, maker):
    assert client.get(f"{API}/me/profile", headers=maker.headers).status_code == 403
    assert client.put(f"{API}/me/profile", headers=maker.headers, json={"full_name": "X"}).status_code == 403


def test_avatar_upload(client, contributor):
    res = client.post(f"{API}/me/profile/avatar", headers=contributor.headers,
                      files={"file": ("me.jpg", b"\xff\xd8\xff" + b"0" * 20, "image/jpeg")})
    assert res.status_code == 200, res.text
    first = res.json()["avatar_url"]
    assert first.startswith("/uploads/avatars/")
    res = client.post(f"{API}/me/profile/avatar", headers=contributor.headers,
                      files={"file": ("me.png", PNG, "image/png")})
    assert not _upload_path(first).exists()
    _upload_path(res.json()["avatar_url"]).unlink()


# ---------- preferences ----------


def test_company_preferences_defaults_and_update(client, maker):
    res = client.get(f"{API}/company/preferences", headers=maker.headers)
    assert res.status_code == 200
    body = res.json()
    assert len(body["notification_prefs"]) == 8
    assert body["notification_prefs"]["newResponses"] is False
    assert body["notification_prefs"]["surveyApproval"] is True
    assert body["custom_settings"] == []

    res = client.put(f"{API}/company/preferences", headers=maker.headers, json={
        "notification_prefs": {"newResponses": True, "aiReport": False, "unknownKey": True},
        "custom_settings": [
            {"id": "1", "name": "Department", "type": "text", "value": "Sales"},
            {"id": "2", "name": "Max", "type": "number", "value": 5},
            {"id": "3", "name": "Advanced", "type": "toggle", "value": True},
        ],
    })
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["notification_prefs"]["newResponses"] is True
    assert body["notification_prefs"]["aiReport"] is False
    assert body["notification_prefs"]["surveyApproval"] is True  # default filled in
    assert "unknownKey" not in body["notification_prefs"]
    assert len(body["custom_settings"]) == 3

    # Sending only one field leaves the others alone.
    res = client.put(f"{API}/company/preferences", headers=maker.headers, json={"notification_prefs": {}})
    assert len(res.json()["custom_settings"]) == 3
    assert client.get(f"{API}/company/preferences", headers=maker.headers).json()["notification_prefs"]["aiReport"] is True


def test_preferences_validation(client, maker):
    res = client.put(f"{API}/company/preferences", headers=maker.headers,
                     json={"custom_settings": [{"id": "1", "name": "X", "type": "toggle", "value": "yes"}]})
    assert res.status_code == 400
    res = client.put(f"{API}/company/preferences", headers=maker.headers,
                     json={"custom_settings": [{"id": "1", "name": "X", "type": "number", "value": True}]})
    assert res.status_code == 400
    res = client.put(f"{API}/company/preferences", headers=maker.headers,
                     json={"notification_prefs": {"aiReport": "no"}})
    assert res.status_code == 422


def test_contributor_preferences(client, contributor, maker):
    res = client.get(f"{API}/me/preferences", headers=contributor.headers)
    assert res.json()["notification_prefs"] == {"push": True, "email": False, "sms": True}
    assert res.json()["privacy_prefs"] == {"publicProfile": True, "dataSharing": False}
    res = client.put(f"{API}/me/preferences", headers=contributor.headers,
                     json={"notification_prefs": {"sms": False}, "privacy_prefs": {"dataSharing": True}})
    assert res.status_code == 200
    body = client.get(f"{API}/me/preferences", headers=contributor.headers).json()
    assert body["notification_prefs"] == {"push": True, "email": False, "sms": False}
    assert body["privacy_prefs"]["dataSharing"] is True

    assert client.get(f"{API}/me/preferences", headers=maker.headers).status_code == 403
    assert client.get(f"{API}/company/preferences", headers=contributor.headers).status_code == 403


# ---------- alert rules ----------


def test_alert_rules_crud(client, make_account):
    maker = make_account("maker")
    other = make_account("maker")
    res = client.post(f"{API}/company/alert-rules", headers=maker.headers,
                      json={"rule_type": "response_percent", "threshold": 80})
    assert res.status_code == 201, res.text
    rule = res.json()
    assert rule["threshold"] == 80.0 and rule["rule_type"] == "response_percent"

    rules = client.get(f"{API}/company/alert-rules", headers=maker.headers).json()
    assert [r["id"] for r in rules] == [rule["id"]]
    assert client.get(f"{API}/company/alert-rules", headers=other.headers).json() == []

    # Another company can't delete it.
    assert client.delete(f"{API}/company/alert-rules/{rule['id']}", headers=other.headers).status_code == 404
    assert client.delete(f"{API}/company/alert-rules/{rule['id']}", headers=maker.headers).status_code == 200
    assert client.get(f"{API}/company/alert-rules", headers=maker.headers).json() == []
    assert client.delete(f"{API}/company/alert-rules/{rule['id']}", headers=maker.headers).status_code == 404


def test_alert_rule_validation(client, maker, contributor):
    post = lambda body, h=maker.headers: client.post(f"{API}/company/alert-rules", headers=h, json=body)  # noqa: E731
    assert post({"rule_type": "deadline_days", "threshold": 0}).status_code == 400
    assert post({"rule_type": "deadline_days", "threshold": -3}).status_code == 400
    assert post({"rule_type": "response_percent", "threshold": 150}).status_code == 400
    assert post({"rule_type": "nonsense", "threshold": 5}).status_code == 422
    assert post({"rule_type": "deadline_days", "threshold": 2}, contributor.headers).status_code == 403


# ---------- notifications ----------


def _notify(db, user_id, title, is_read=False):
    n = Notification(user_id=user_id, type=NotificationType.REWARD, title=title, message="msg", is_read=is_read)
    db.add(n)
    db.commit()
    return n.id


def test_notifications_list_and_read(client, db, make_account):
    me = make_account("contributor")
    other = make_account("maker")
    first = _notify(db, me.id, "First")
    second = _notify(db, me.id, "Second")
    _notify(db, me.id, "Old", is_read=True)
    others = _notify(db, other.id, "Not yours")

    items = client.get(f"{API}/notifications", headers=me.headers).json()
    assert [n["title"] for n in items] == ["Old", "Second", "First"]  # newest first
    assert items[0]["created_at"].endswith("Z")
    unread = client.get(f"{API}/notifications?unread_only=true", headers=me.headers).json()
    assert {n["id"] for n in unread} == {first, second}
    assert client.get(f"{API}/notifications/unread-count", headers=me.headers).json() == {"count": 2}

    res = client.post(f"{API}/notifications/{first}/read", headers=me.headers)
    assert res.status_code == 200 and res.json()["is_read"] is True
    assert client.get(f"{API}/notifications/unread-count", headers=me.headers).json() == {"count": 1}

    assert client.post(f"{API}/notifications/{others}/read", headers=me.headers).status_code == 404
    assert client.post(f"{API}/notifications/999999/read", headers=me.headers).status_code == 404

    res = client.post(f"{API}/notifications/read-all", headers=me.headers)
    assert res.json()["updated"] == 1
    assert client.get(f"{API}/notifications/unread-count", headers=me.headers).json() == {"count": 0}
    # The other user's notification is untouched.
    assert client.get(f"{API}/notifications/unread-count", headers=other.headers).json() == {"count": 1}


def test_notifications_need_login(client):
    assert client.get(f"{API}/notifications").status_code == 401


# ---------- support ----------


def test_support_tickets(client, make_account):
    me = make_account("contributor")
    other = make_account("maker")
    res = client.post(f"{API}/support/tickets", headers=me.headers,
                      json={"topic": " Payment ", "message": "My reward is missing."})
    assert res.status_code == 201, res.text
    ticket = res.json()
    assert ticket["code"] == f"TKT-{ticket['id']}"
    assert ticket["topic"] == "Payment" and ticket["status"] == "pending"

    client.post(f"{API}/support/tickets", headers=other.headers, json={"topic": "Other", "message": "Hi"})
    mine = client.get(f"{API}/support/tickets", headers=me.headers).json()
    assert [t["id"] for t in mine] == [ticket["id"]]
    # Makers can use support too.
    assert len(client.get(f"{API}/support/tickets", headers=other.headers).json()) == 1


def test_support_ticket_validation(client, contributor):
    post = lambda body: client.post(f"{API}/support/tickets", headers=contributor.headers, json=body)  # noqa: E731
    assert post({"topic": "  ", "message": "x"}).status_code == 400
    assert post({"topic": "Payment", "message": "   "}).status_code == 400
    assert post({"topic": "Payment"}).status_code == 422
    assert post({"topic": "x" * 61, "message": "x"}).status_code == 422
