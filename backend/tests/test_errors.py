"""Every error answer is JSON with a readable `detail`; internals never leak."""
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.errors import BusinessError, register_error_handlers


def _app():
    app = FastAPI()
    register_error_handlers(app)

    @app.get("/rule")
    async def rule():
        raise BusinessError("Only 0 left of Vivo Y21 Battery", code="no_stock")

    @app.get("/boom")
    async def boom():
        raise RuntimeError("secret internals: mongodb://user:pass@host")

    return app


def test_business_error_is_a_400_with_message_and_code():
    r = TestClient(_app()).get("/rule")
    assert r.status_code == 400
    assert r.json() == {"detail": "Only 0 left of Vivo Y21 Battery", "code": "no_stock"}


def test_unexpected_error_is_a_polite_500_without_internals():
    r = TestClient(_app(), raise_server_exceptions=False).get("/boom")
    assert r.status_code == 500
    body = r.json()
    assert body["code"] == "server_error"
    assert "secret" not in r.text and "mongodb" not in r.text


def test_unknown_route_and_bad_input_stay_json(client):
    r = client.get("/api/v1/no-such-thing")
    assert r.status_code == 404 and "detail" in r.json()
    r = client.post("/api/v1/auth/login", data={})
    assert r.status_code == 422 and isinstance(r.json()["detail"], list)


def test_list_paging_is_checked(api):
    assert isinstance(api.get("/repairs?limit=2"), list)
    api.get("/repairs?limit=501", expect=422)  # above this list's maximum
    api.get("/repairs?skip=-1", expect=422)
