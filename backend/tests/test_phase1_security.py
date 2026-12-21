"""Unit tests for Phase 1 FastAPI JWT verification and campus gate enforcement."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from fastapi.testclient import TestClient
from jose import jwt

from core.config import settings
from main import app


def _make_hs256_token(
    sub: str,
    email: str,
    secret: str,
    exp_delta_minutes: int = 15,
) -> str:
    payload = {
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "exp": int((datetime.now(timezone.utc) + timedelta(minutes=exp_delta_minutes)).timestamp()),
    }
    return jwt.encode(payload, secret, algorithm="HS256")


class _FakeTableQuery:
    def __init__(self, rows_by_id: dict[str, dict]):
        self._rows = rows_by_id
        self._target_id: str | None = None
        self._upsert_row: dict | None = None

    def select(self, *_args, **_kwargs):
        return self

    def eq(self, col: str, val: str):
        if col == "id":
            self._target_id = val
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def upsert(self, row: dict, **_kwargs):
        self._upsert_row = row
        self._rows[row["id"]] = row
        return self

    def execute(self):
        if self._upsert_row is not None:
            return SimpleNamespace(data=[self._upsert_row])
        if self._target_id and self._target_id in self._rows:
            return SimpleNamespace(data=[self._rows[self._target_id]])
        return SimpleNamespace(data=[])


class _FakeSupabaseAdmin:
    def __init__(self, rows_by_id: dict[str, dict]):
        self._rows = rows_by_id

    def table(self, name: str):
        assert name == "student_profiles"
        return _FakeTableQuery(self._rows)


def test_auth_me_missing_token_returns_401():
    client = TestClient(app)
    res = client.get("/auth/me")
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_auth_me_invalid_token_returns_401(monkeypatch):
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", "test-secret-key-for-hs256")
    client = TestClient(app)
    res = client.get("/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "INVALID_OR_EXPIRED_TOKEN"


def test_auth_me_expired_token_returns_401(monkeypatch):
    secret = "test-secret-key-for-hs256"
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", secret)
    token = _make_hs256_token("user-1", "student.a@campus.ac.in", secret, exp_delta_minutes=-5)
    client = TestClient(app)
    res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "INVALID_OR_EXPIRED_TOKEN"


def test_auth_me_unverified_student_returns_403(monkeypatch):
    secret = "test-secret-key-for-hs256"
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", secret)
    fake_admin = _FakeSupabaseAdmin(
        {
            "user-unverified": {
                "id": "user-unverified",
                "email": "outsider@gmail.com",
                "display_name": "Outsider",
                "college_domain": "gmail.com",
                "campus_id": "blr-koramangala",
                "is_verified": False,
                "monthly_rerolls_remaining": 1,
                "dinecash_balance_inr": 0,
            }
        }
    )
    monkeypatch.setattr("core.security.get_supabase_admin", lambda: fake_admin)

    token = _make_hs256_token("user-unverified", "outsider@gmail.com", secret)
    client = TestClient(app)
    res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    assert res.json()["error"]["code"] == "STUDENT_NOT_VERIFIED"


def test_auth_me_verified_student_returns_200(monkeypatch):
    secret = "test-secret-key-for-hs256"
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", secret)
    fake_admin = _FakeSupabaseAdmin(
        {
            "user-verified": {
                "id": "user-verified",
                "email": "student.a@campus.ac.in",
                "display_name": "Student A (Host)",
                "college_domain": "campus.ac.in",
                "campus_id": "blr-koramangala",
                "is_verified": True,
                "monthly_rerolls_remaining": 1,
                "dinecash_balance_inr": 0,
            }
        }
    )
    monkeypatch.setattr("core.security.get_supabase_admin", lambda: fake_admin)

    token = _make_hs256_token("user-verified", "student.a@campus.ac.in", secret)
    client = TestClient(app)
    res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["id"] == "user-verified"
    assert body["is_verified"] is True
    assert body["monthly_rerolls_remaining"] == 1


def test_auth_me_autoprovisions_academic_student(monkeypatch):
    secret = "test-secret-key-for-hs256"
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", secret)
    fake_admin = _FakeSupabaseAdmin({})
    monkeypatch.setattr("core.security.get_supabase_admin", lambda: fake_admin)

    token = _make_hs256_token("new-student-1", "aarav.sharma@iiitb.ac.in", secret)
    client = TestClient(app)
    res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["email"] == "aarav.sharma@iiitb.ac.in"
    assert body["college_domain"] == "iiitb.ac.in"
    assert body["is_verified"] is True


def test_auth_hubs_includes_coimbatore_and_custom_slug_helper():
    from core.campus import sanitize_campus_id

    client = TestClient(app)
    res = client.get("/auth/hubs")
    assert res.status_code == 200
    hubs = res.json()["hubs"]
    ids = {h["campus_id"] for h in hubs}
    assert "cbe-peelamedu" in ids
    assert "cbe-rspuram" in ids
    assert "erd-broughroad" in ids
    assert "erd-thindal" in ids
    assert "hyd-gachibowli" in ids
    assert "hyd-jubileehills" in ids
    assert "blr-koramangala" in ids

    assert sanitize_campus_id("custom-coimbatore-psg-tech") == "custom-coimbatore-psg-tech"
    assert sanitize_campus_id("cbe-peelamedu") == "cbe-peelamedu"
    assert sanitize_campus_id("erd-broughroad") == "erd-broughroad"
    assert sanitize_campus_id("hyd-gachibowli") == "hyd-gachibowli"
    assert sanitize_campus_id("invalid hub!!") == "blr-koramangala"
