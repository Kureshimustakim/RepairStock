"""The in-app "Update available" check: only a well-formed release of our own
repository is offered, and a missing release simply means no update."""
from app.services import app_update

REPO = "Kureshimustakim/RepairStock-app"
GOOD = {"version": "1.0.52", "build": 52, "notes": "New bottom bar",
        "apk": f"https://github.com/{REPO}/releases/download/v1.0.52/RepairStock-1.0.52.apk"}


def test_clean_accepts_only_our_release():
    assert app_update.clean(GOOD, REPO) == GOOD
    assert app_update.clean({**GOOD, "apk": "https://evil.example/app.apk"}, REPO) == {"version": None}
    assert app_update.clean({**GOOD, "version": "latest"}, REPO) == {"version": None}
    assert app_update.clean({**GOOD, "build": "52"}, REPO) == {"version": None}


def test_latest_endpoint_without_login(client, monkeypatch):
    monkeypatch.setattr(app_update.settings, "APP_RELEASES_REPO", REPO)
    monkeypatch.setattr(app_update, "_cache", {"at": 0.0, "value": None})
    monkeypatch.setattr(app_update, "_fetch", lambda repo: GOOD)
    assert client.get("/api/v1/app/latest").json() == GOOD

    def down(repo):
        raise OSError("no release yet")
    monkeypatch.setattr(app_update, "_cache", {"at": 0.0, "value": None})
    monkeypatch.setattr(app_update, "_fetch", down)
    assert client.get("/api/v1/app/latest").json() == {"version": None}
