from collections import deque
from datetime import UTC, datetime, timedelta
from time import monotonic
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update

from app.core.config import COOKIE_NAME
from app.core.security import hash_password, token_digest
from app.db.session import SessionLocal
from app.main import app
from app.modules.auth.models import LoginSession
from app.modules.auth.router import _attempts
from app.modules.users.models import User

BASE = "/api/v1/auth"
LOGIN = BASE + "/login"
ME = BASE + "/me"
LOGOUT = BASE + "/logout"
ORIGIN = "http://localhost:3200"


@pytest.fixture
def client():
    _attempts.clear()
    with TestClient(app, headers={"Origin": ORIGIN}) as client:
        yield client


@pytest.fixture
def credentials():
    data = {"username": uuid4().hex, "password": "  " + uuid4().hex + " "}
    with SessionLocal() as db:
        user = User(
            username=data["username"], password_hash=hash_password(data["password"])
        )
        db.add(user)
        db.commit()
        try:
            yield data
        finally:
            db.execute(delete(User).where(User.id == user.id))
            db.commit()


def set_disabled(username):
    with SessionLocal.begin() as db:
        db.execute(
            update(User).where(User.username == username).values(is_active=False)
        )


def test_lifecycle(client, credentials):
    assert client.get(ME).status_code == 401
    response = client.post(
        LOGIN, json={**credentials, "username": " " + credentials["username"] + " "}
    )
    assert response.status_code == 200
    assert set(response.json()) == {"id", "username"}
    assert response.json()["username"] == credentials["username"]
    cookie = response.headers["set-cookie"].lower()
    assert (
        "httponly" in cookie and "samesite=lax" in cookie and "max-age=604800" in cookie
    )
    token = client.cookies[COOKIE_NAME]
    with SessionLocal() as db:
        session = db.scalar(
            select(LoginSession).where(LoginSession.token_hash == token_digest(token))
        )
        assert session and session.token_hash != token
        assert (
            timedelta(days=7, seconds=-10)
            < session.expires_at - datetime.now(UTC)
            <= timedelta(days=7)
        )
    assert client.get(ME).json() == response.json()
    assert client.post(LOGOUT).status_code == 204
    assert COOKIE_NAME not in client.cookies
    client.cookies.set(COOKIE_NAME, token)
    assert client.get(ME).status_code == 401
    assert client.post(LOGOUT).status_code == 204


def test_failures(client, credentials):
    wrong = client.post(
        LOGIN, json={**credentials, "password": credentials["password"].strip()}
    )
    missing = client.post(LOGIN, json={**credentials, "username": uuid4().hex})
    set_disabled(credentials["username"])
    disabled = client.post(LOGIN, json=credentials)
    assert wrong.status_code == missing.status_code == disabled.status_code == 401
    assert wrong.json() == missing.json() == disabled.json()
    assert COOKIE_NAME not in client.cookies


@pytest.mark.parametrize("cause", ["expired", "disabled"])
def test_invalidated(client, credentials, cause):
    assert client.post(LOGIN, json=credentials).status_code == 200
    if cause == "expired":
        with SessionLocal.begin() as db:
            db.execute(
                update(LoginSession)
                .where(
                    LoginSession.token_hash == token_digest(client.cookies[COOKIE_NAME])
                )
                .values(expires_at=datetime.now(UTC) - timedelta(minutes=1))
            )
    else:
        set_disabled(credentials["username"])
    assert client.get(ME).status_code == 401


def test_request_checks(client, credentials):
    response = client.post(LOGIN, json={**credentials, "username": "  "})
    assert response.status_code == 422 and credentials["password"] not in response.text
    assert (
        client.post(
            LOGIN, json=credentials, headers={"Origin": "https://other.invalid"}
        ).status_code
        == 403
    )
    del client.headers["Origin"]
    assert client.post(LOGOUT).status_code == 403


def test_throttle(client, credentials):
    _attempts["testclient"] = deque([monotonic()] * 30)
    assert client.post(LOGIN, json=credentials).status_code == 429
    _attempts["testclient"] = deque([monotonic() - 61] * 30)
    assert client.post(LOGIN, json=credentials).status_code == 200


def test_logout_only_here(client, credentials):
    with TestClient(app, headers={"Origin": ORIGIN}) as other:
        for browser in [client, other]:
            assert browser.post(LOGIN, json=credentials).status_code == 200
        assert client.post(LOGOUT).status_code == 204
        assert other.get(ME).status_code == 200
