"""Login: owner only, removed routes stay gone, wrong-password lock per device."""


def test_login_is_owner_only(client, mongo):
    mongo.users.insert_one({"id": "staff-1", "username": "staffer", "email": "s@example.com", "full_name": "S",
                            "role": "staff", "hashed_password": "x"})
    r = client.post("/api/v1/auth/login", data={"username": "staffer", "password": "whatever"})
    assert r.status_code == 401
    assert client.get("/api/v1/reports/home").status_code == 401
    for gone in ("/api/v1/users", "/api/v1/sync/pull", "/api/v1/orders/all", "/api/v1/products", "/api/v1/auth/register"):
        assert client.get(gone).status_code in (404, 405), gone


def test_wrong_passwords_lock_only_that_device(client):
    bad = {"username": "owner", "password": "Wrong-Pass-1!"}
    good = {"username": "owner", "password": "Owner-Test-123!"}
    attacker, owner_phone = {"X-Forwarded-For": "203.0.113.9"}, {"X-Forwarded-For": "198.51.100.7"}
    for _ in range(5):
        assert client.post("/api/v1/auth/login", data=bad, headers=attacker).status_code == 401
    locked = client.post("/api/v1/auth/login", data=good, headers=attacker)
    assert locked.status_code == 429 and "minute" in locked.json()["detail"]
    assert client.post("/api/v1/auth/login", data=good, headers=owner_phone).status_code == 200
    assert client.post("/api/v1/auth/forgot-password", json={"email": "owner@example.com"}).status_code == 404
