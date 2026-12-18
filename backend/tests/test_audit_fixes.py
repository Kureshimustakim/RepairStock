"""Audit fixes: expense dates are real and not in the future, a backup only
counts once the app says the file was saved, and a password change logs out
every other device."""
import time

NEW_PASSWORD = "Changed-Pass-456!"
OLD_PASSWORD = "Owner-Test-123!"


def test_expense_date_must_be_real_and_not_future(api, mongo):
    base = {"category": "Electricity", "amount": 100, "mode": "cash", "note": "audit-date-test"}
    try:
        for bad in ("abc", "2099-01-01", "2026-02-30", "2026-1-5"):
            api.post("/payments/expense", expect=400, json={**base, "date": bad})
        saved = api.post("/payments/expense", {**base, "date": "2026-01-05"})
        assert saved["date"] == "2026-01-05"
        assert api.post("/payments/expense", base)["date"]   # empty date = today
    finally:
        mongo.payments.delete_many({"note": "audit-date-test"})   # keep the other tests' totals clean


def test_backup_counts_only_after_the_app_confirms(api, mongo):
    mongo.app_state.delete_one({"_id": "backup"})
    api.get("/data/export?record=false")
    assert api.get("/data/backup-status")["days"] is None
    assert api.post("/data/backup-done")["days"] == 0
    mongo.app_state.delete_one({"_id": "backup"})
    api.get("/data/export")                               # older apps: counts straight away
    assert api.get("/data/backup-status")["days"] == 0


def _login(client, password, ip):
    r = client.post("/api/v1/auth/login", data={"username": "owner", "password": password},
                    headers={"CF-Connecting-IP": ip})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _me(client, token):
    return client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code


def test_password_change_logs_out_other_devices(client, mongo):
    other_phone = _login(client, OLD_PASSWORD, "192.0.2.21")
    this_phone = _login(client, OLD_PASSWORD, "192.0.2.22")
    time.sleep(1.1)   # tokens carry whole seconds
    r = client.post("/api/v1/auth/change-password", headers={"Authorization": f"Bearer {this_phone}"},
                    json={"current_password": OLD_PASSWORD, "new_password": NEW_PASSWORD})
    assert r.status_code == 200, r.text
    fresh = r.json()["access_token"]
    try:
        assert _me(client, other_phone) == 401
        assert _me(client, this_phone) == 401
        assert _me(client, fresh) == 200                  # this device carries on
        assert _me(client, _login(client, NEW_PASSWORD, "192.0.2.23")) == 200
    finally:
        # Put the old password back and let the other tests' token work again.
        client.post("/api/v1/auth/change-password", headers={"Authorization": f"Bearer {fresh}"},
                    json={"current_password": NEW_PASSWORD, "new_password": OLD_PASSWORD})
        mongo.users.update_one({"username": "owner"}, {"$unset": {"password_changed_at": ""}})
