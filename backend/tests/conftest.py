"""Tests run against a throwaway database on the local MongoDB, dropped at
the end. Run from backend/: .venv\\Scripts\\python.exe -m pytest"""
import os
import uuid

import pytest

TEST_DB = f"repair_stock_test_{uuid.uuid4().hex[:8]}"
os.environ["MONGO_URL"] = os.environ.get("MONGO_TEST_URL", "mongodb://127.0.0.1:27017")
os.environ["DB_NAME"] = TEST_DB
os.environ["SECRET_KEY"] = "test-secret-" + uuid.uuid4().hex
os.environ["ALLOW_DEFAULT_ADMIN_BOOTSTRAP"] = "true"
os.environ["BOOTSTRAP_ADMIN_USERNAME"] = "owner"
os.environ["BOOTSTRAP_ADMIN_EMAIL"] = "owner@example.com"
os.environ["BOOTSTRAP_ADMIN_PASSWORD"] = "Owner-Test-123!"

from fastapi.testclient import TestClient  # noqa: E402
from pymongo import MongoClient  # noqa: E402

OWNER_PASSWORD = os.environ["BOOTSTRAP_ADMIN_PASSWORD"]


@pytest.fixture(scope="session")
def client():
    from app.main import app

    with TestClient(app) as c:
        yield c
    with MongoClient(os.environ["MONGO_URL"]) as mc:
        mc.drop_database(TEST_DB)


@pytest.fixture(scope="session")
def api(client):
    r = client.post("/api/v1/auth/login", data={"username": "owner", "password": OWNER_PASSWORD})
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]

    class Api:
        raw = client

        def _call(self, method, path, expect=200, **kw):
            headers = {"Authorization": f"Bearer {token}", **kw.pop("headers", {})}
            r = client.request(method, "/api/v1" + path, headers=headers, **kw)
            assert r.status_code == expect, f"{method} {path} -> {r.status_code}: {r.text}"
            return r.json() if r.headers.get("content-type", "").startswith("application/json") else r

        def get(self, path, **kw):
            return self._call("GET", path, **kw)

        def post(self, path, json=None, **kw):
            return self._call("POST", path, json=json, **kw)

        def put(self, path, json=None, **kw):
            return self._call("PUT", path, json=json, **kw)

        def patch(self, path, json=None, **kw):
            return self._call("PATCH", path, json=json, **kw)

        def delete(self, path, **kw):
            return self._call("DELETE", path, **kw)

    return Api()


@pytest.fixture(scope="session")
def mongo():
    with MongoClient(os.environ["MONGO_URL"]) as mc:
        yield mc[TEST_DB]
