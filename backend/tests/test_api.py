import os
from datetime import datetime, timedelta, timezone

import pytest

os.environ.update(JWT_SECRET="x" * 40, TABLE_NAME="kp-test", AWS_DEFAULT_REGION="eu-north-1",
                  AWS_ACCESS_KEY_ID="test", AWS_SECRET_ACCESS_KEY="test")

from moto import mock_aws  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import auth, db, learning  # noqa: E402
from app import main  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture
def client():
    with mock_aws():
        db.table.cache_clear()
        db.create_table_if_missing()
        # TestClient talks http://testserver; the cookie is Secure, so use https base.
        yield TestClient(app, base_url="https://testserver")


def register(c, email="a@b.co"):
    r = c.post("/api/auth/register", json={"email": email, "password": "hunter2hunter2", "name": "Ann"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_register_login_me(client):
    h = register(client)
    assert client.get("/api/me", headers=h).json()["name"] == "Ann"
    assert client.post("/api/auth/register", json={"email": "A@B.co", "password": "hunter2hunter2", "name": "x"}).status_code == 409
    assert client.post("/api/auth/login", json={"email": "a@b.co", "password": "wrongwrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "nobody@b.co", "password": "wrongwrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "a@b.co", "password": "hunter2hunter2"}).status_code == 200
    assert client.get("/api/me").status_code == 401
    assert client.get("/api/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_register_rejects_bad_names_and_emails(client):
    ok = {"email": "c@b.co", "password": "hunter2hunter2", "name": "  Cy  "}
    for bad in ({"name": "   "}, {"name": "x" * 41}, {"name": "Cy\u202e"}, {"name": "Cy\x07"},
                {"email": "c\u00e9@b.co"}, {"email": "c\x7f@b.co"}):
        assert client.post("/api/auth/register", json={**ok, **bad}).status_code == 422, bad
    h = {"Authorization": f"Bearer {client.post('/api/auth/register', json=ok).json()['access_token']}"}
    assert client.get("/api/me", headers=h).json()["name"] == "Cy"


def test_refresh_rotates_and_detects_reuse(client, monkeypatch):
    register(client)
    first = client.cookies.get("kp_refresh")
    r = client.post("/api/auth/refresh")
    assert r.status_code == 200 and r.json()["access_token"]
    second = client.cookies.get("kp_refresh")
    assert second and second != first
    assert client.post("/api/auth/refresh").status_code == 200  # the successor gets used
    third = client.cookies.get("kp_refresh")
    # Old token reused long after its successor was used -> whole login family is revoked.
    real_time = auth.time.time
    monkeypatch.setattr(auth.time, "time", lambda: real_time() + 120)
    client.cookies.set("kp_refresh", first, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401
    client.cookies.set("kp_refresh", third, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401


def test_lost_refresh_reply_keeps_login(client, monkeypatch):
    register(client)
    first = client.cookies.get("kp_refresh")
    assert client.post("/api/auth/refresh").status_code == 200
    lost = client.cookies.get("kp_refresh")  # the phone never stored this one
    real_time = auth.time.time
    monkeypatch.setattr(auth.time, "time", lambda: real_time() + 3600)
    client.cookies.set("kp_refresh", first, path="/api/auth")
    r = client.post("/api/auth/refresh")
    assert r.status_code == 200
    fresh = r.cookies.get("kp_refresh")
    client.cookies.clear()
    client.cookies.set("kp_refresh", lost, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401  # the lost successor is retired
    client.cookies.set("kp_refresh", fresh, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 200  # the learner is still logged in


def test_login_locks_after_repeated_wrong_passwords(client, monkeypatch):
    register(client)
    wrong = {"email": "a@b.co", "password": "wrongwrong"}
    for _ in range(10):
        assert client.post("/api/auth/login", json=wrong).status_code == 401
    assert client.post("/api/auth/login", json={**wrong, "password": "hunter2hunter2"}).status_code == 429
    import app.main as main
    real_time = main.time.time
    monkeypatch.setattr(main.time, "time", lambda: real_time() + 16 * 60)
    assert client.post("/api/auth/login", json={**wrong, "password": "hunter2hunter2"}).status_code == 200


def test_logout_revokes(client):
    register(client)
    token = client.cookies.get("kp_refresh")
    client.post("/api/auth/logout")
    client.cookies.set("kp_refresh", token, path="/api/auth")
    assert client.post("/api/auth/refresh").status_code == 401


def test_session_updates_progress(client):
    h = register(client)
    body = {"lesson": "c1.s1", "kind": "lesson", "correct": 9, "total": 10, "seconds": 280,
            "local_day": "2026-12-12", "items": [{"id": "k.a", "correct": True}, {"id": "k.i", "correct": False}]}
    r = client.post("/api/sessions", json=body, headers=h).json()
    assert r["grade"] == 8 and r["streak"] == 1 and r["xp"] == 80
    p = client.get("/api/progress", headers=h).json()
    assert p["lessons"]["c1.s1"]["best"] == 8
    assert "k.i" in p["srs"] and len(p["history"]) == 1
    user_pk = "USER#" + auth.read_access(h["Authorization"][7:])
    assert db.query_prefix(user_pk, "HIST#", newest=1)[0]["lesson"] == "c1.s1"
    body["local_day"] = "2026-12-13"
    assert client.post("/api/sessions", json=body, headers=h).json()["streak"] == 2
    assert client.post("/api/sessions", json={**body, "correct": 11}, headers=h).status_code == 422
    # A retried save (same id) counts once.
    once = client.post("/api/sessions", json={**body, "id": "3f2a-retry"}, headers=h).json()
    assert client.post("/api/sessions", json={**body, "id": "3f2a-retry"}, headers=h).json() == once
    assert client.get("/api/progress", headers=h).json()["lessons"]["c1.s1"]["attempts"] == 3
    assert client.put("/api/settings", json={"settings": {"theme": "night", "speed": 0.9}}, headers=h).status_code == 200
    assert client.get("/api/me", headers=h).json()["settings"]["speed"] == 0.9
    assert client.put("/api/settings", json={"settings": {"a": [1.5]}}, headers=h).status_code == 200
    assert client.get("/api/me", headers=h).json()["settings"] == {"a": [1.5]}
    assert client.put("/api/settings", json={"settings": {"big": "x" * 5000}}, headers=h).status_code == 413


def test_grade_rubric():
    assert [learning.grade(c, 100) for c in (100, 96, 90, 80, 75, 10)] == [10, 9, 8, 7, 6, 1]
    assert learning.grade(0, 0) == 1


def test_fsrs_grows_on_success_and_shrinks_on_lapse():
    now = datetime(2026, 1, 1, tzinfo=timezone.utc)
    s = learning.srs_update(None, True, now)
    assert s["due"].startswith("2026-01-05")  # first Good -> stability 3.7 -> 4 days
    later = now + timedelta(days=3)
    s2 = learning.srs_update(s, True, later)
    assert s2["stability"] > s["stability"]
    s3 = learning.srs_update(s2, False, later + timedelta(days=10))
    assert s3["stability"] < s2["stability"] and s3["lapses"] == 1


def test_streak():
    assert learning.streak_update(None, 0, "2026-01-01") == 1
    assert learning.streak_update("2026-01-01", 1, "2026-01-01") == 1
    assert learning.streak_update("2026-01-01", 1, "2026-01-02") == 2
    assert learning.streak_update("2026-01-01", 5, "2026-01-03") == 6  # one missed day forgiven
    assert learning.streak_update("2026-01-01", 5, "2026-01-05") == 1


def test_admin_manages_learners(client, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "boss@b.co")
    anyone = register(client, "walk-in@b.co")  # sign-up stays open to everyone
    assert client.get("/api/me", headers=anyone).json()["admin"] is False
    assert client.post("/api/auth/register", json={"email": "Boss@b.co", "password": "hunter2hunter2", "name": "x"}).status_code == 403
    main.create_user("boss@b.co", "Boss", "hunter2hunter2")  # the owner's account exists before sign-up opens
    r = client.post("/api/auth/login", json={"email": "boss@b.co", "password": "hunter2hunter2"})
    boss = {"Authorization": f"Bearer {r.json()['access_token']}"}
    assert client.get("/api/me", headers=boss).json()["admin"] is True

    r = client.post("/api/admin/users", headers=boss, json={"email": "Ann@B.co", "password": "hunter2hunter2", "name": "Ann"})
    assert r.status_code == 201, r.text
    ann_id = r.json()["id"]
    ann = {"Authorization": f"Bearer {client.post('/api/auth/login', json={'email': 'ann@b.co', 'password': 'hunter2hunter2'}).json()['access_token']}"}
    assert client.get("/api/admin/users", headers=ann).status_code == 403
    assert client.post("/api/auth/register", json={"email": "walk-in@b.co", "password": "hunter2hunter2", "name": "x"}).status_code == 409
    assert [u["email"] for u in client.get("/api/admin/users", headers=boss).json()] == ["ann@b.co", "boss@b.co", "walk-in@b.co"]

    client.post("/api/sessions", headers=ann, json={"lesson": "c01.s01", "kind": "lesson", "correct": 9, "total": 10,
                                                   "seconds": 300, "local_day": "2026-12-16", "items": [{"id": "k.a", "correct": True}]})
    assert client.get(f"/api/admin/users/{ann_id}", headers=boss).json()["progress"]["lessons"]["c01.s01"]["best"] == 8

    r = client.patch(f"/api/admin/users/{ann_id}", headers=boss, json={"name": "Anna", "email": "anna@b.co", "password": "newpass123"})
    assert r.json()["name"] == "Anna" and r.json()["email"] == "anna@b.co"
    assert client.post("/api/auth/login", json={"email": "ann@b.co", "password": "hunter2hunter2"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "anna@b.co", "password": "newpass123"}).status_code == 200

    assert client.delete(f"/api/admin/users/{ann_id}/progress", headers=boss).status_code == 204
    detail = client.get(f"/api/admin/users/{ann_id}", headers=boss).json()
    assert detail["progress"]["lessons"] == {} and detail["xp"] == 0

    assert client.delete(f"/api/admin/users/{ann_id}", headers=boss).status_code == 204
    assert client.get(f"/api/admin/users/{ann_id}", headers=boss).status_code == 404
    assert client.post("/api/auth/login", json={"email": "anna@b.co", "password": "newpass123"}).status_code == 401
    boss_id = next(u["id"] for u in client.get("/api/admin/users", headers=boss).json())
    assert client.delete(f"/api/admin/users/{boss_id}", headers=boss).status_code == 400

    # A stale profile that shares an email must not free the address its real owner still uses.
    db.put({"pk": "USER#" + "0" * 32, "sk": "PROFILE", "email": "walk-in@b.co", "name": "Old"})
    assert client.delete("/api/admin/users/" + "0" * 32, headers=boss).status_code == 204
    assert client.post("/api/auth/login", json={"email": "walk-in@b.co", "password": "hunter2hunter2"}).status_code == 200
