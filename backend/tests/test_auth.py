"""Login: owner only, removed routes stay gone, wrong-password lock per device
address only (never the whole account), and a faked X-Forwarded-For is ignored."""


def test_login_is_owner_only(client, mongo):
    mongo.users.insert_one({"id": "staff-1", "username": "staffer", "email": "s@example.com", "full_name": "S",
                            "role": "staff", "hashed_password": "x"})
    r = client.post("/api/v1/auth/login", data={"username": "staffer", "password": "whatever"})
    assert r.status_code == 401
    assert client.get("/api/v1/reports/home").status_code == 401
    for gone in ("/api/v1/users", "/api/v1/sync/pull", "/api/v1/orders/all", "/api/v1/products", "/api/v1/auth/register"):
        assert client.get(gone).status_code in (404, 405), gone


BAD = {"username": "owner", "password": "Wrong-Pass-1!"}
GOOD = {"username": "owner", "password": "Owner-Test-123!"}


def login(client, data, ip, **extra):
    return client.post("/api/v1/auth/login", data=data, headers={"CF-Connecting-IP": ip, **extra})


def test_wrong_passwords_lock_only_that_device(client):
    for _ in range(5):
        assert login(client, BAD, "203.0.113.9").status_code == 401
    locked = login(client, GOOD, "203.0.113.9")
    assert locked.status_code == 429 and "this device" in locked.json()["detail"]
    assert login(client, GOOD, "198.51.100.7").status_code == 200   # the owner's own phone still works
    assert client.post("/api/v1/auth/forgot-password", json={"email": "owner@example.com"}).status_code == 404


def test_faked_forwarded_header_does_not_dodge_the_lock(client):
    for i in range(5):
        assert login(client, BAD, "203.0.113.20", **{"X-Forwarded-For": f"10.0.0.{i}"}).status_code == 401
    assert login(client, GOOD, "203.0.113.20", **{"X-Forwarded-For": "10.0.0.99"}).status_code == 429


def test_other_usernames_count_for_the_same_device(client):
    for name in ("owner", "admin", "shop", "root", "test"):
        assert login(client, {"username": name, "password": "x-Wrong-1!"}, "203.0.113.30").status_code == 401
    assert login(client, GOOD, "203.0.113.30").status_code == 429


def test_account_is_never_locked(client):
    # 40 wrong passwords from 40 different addresses: the owner can still log in
    for i in range(40):
        assert login(client, BAD, f"192.0.2.{i + 1}").status_code == 401
    assert login(client, GOOD, "198.51.100.50").status_code == 200
