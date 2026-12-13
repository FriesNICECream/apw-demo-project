import sys
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from io import StringIO
from threading import Barrier
from time import monotonic
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

from app.core.config import COOKIE_NAME
from app.core.security import hash_password, token_digest, verify_password
from app.create_user import main as create_account
from app.db.session import SessionLocal
from app.main import app
from app.modules.auth import router, service
from app.modules.auth.models import LoginSession
from app.modules.auth.schemas import Registration
from app.modules.users.models import User

BASE = "/api/v1/auth"
REGISTER = BASE + "/register"
LOGIN = BASE + "/login"
ME = BASE + "/me"
LOGOUT = BASE + "/logout"
ORIGIN = "http://localhost:3200"


@pytest.fixture
def client():
    router._attempts.clear()
    router._registration_attempts.clear()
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
    router._attempts["testclient"] = deque([monotonic()] * 30)
    assert client.post(LOGIN, json=credentials).status_code == 429
    router._attempts["testclient"] = deque([monotonic() - 61] * 30)
    assert client.post(LOGIN, json=credentials).status_code == 200


def test_logout_only_here(client, credentials):
    with TestClient(app, headers={"Origin": ORIGIN}) as other:
        for browser in [client, other]:
            assert browser.post(LOGIN, json=credentials).status_code == 200
        assert client.post(LOGOUT).status_code == 204
        assert other.get(ME).status_code == 200


@pytest.fixture
def new_account():
    name = "A" + uuid4().hex[:31]
    yield {"username": name, "password": " " + uuid4().hex + " "}
    with SessionLocal.begin() as db:
        db.execute(
            delete(User).where(User.username.in_([name, name.lower(), name * 2]))
        )


@pytest.mark.parametrize("size", [8, 1024])
def test_register(client, new_account, size):
    data = {
        "username": new_account["username"] * 2,
        "password": " " + "密" * (size - 2) + " ",
    }
    response = client.post(
        REGISTER, json={**data, "username": "  " + data["username"] + "  "}
    )
    assert response.status_code == 201
    assert response.headers["cache-control"] == "no-store"
    assert "set-cookie" not in response.headers
    assert client.get(ME).status_code == 401
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == data["username"]))
        assert user and user.is_active
        assert response.json() == {"id": str(user.id), "username": user.username}
        assert user.password_hash.startswith("$argon2id$")
        assert verify_password(user.password_hash, data["password"])
        assert not db.scalar(
            select(LoginSession).where(LoginSession.user_id == user.id)
        )
    assert client.post(LOGIN, json=data).json() == response.json()


def test_single_character_username(new_account):
    assert Registration(**{**new_account, "username": " 字 "}).username == "字"


@pytest.mark.parametrize(
    "invalid",
    [
        {"username": ""},
        {"username": "  "},
        {"username": "a" * 65},
        {"username": "ab\x00c"},
        {"username": "a\x7fb"},
        {"password": "a" * 7},
        {"password": " " * 8},
        {"password": "a" * 1025},
    ],
)
def test_register_invalid(client, new_account, invalid):
    data = {**new_account, **invalid}
    response = client.post(REGISTER, json=data)
    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_INPUT"
    assert data["password"] not in response.text


def test_register_preserves_session_and_case(client, new_account):
    assert client.post(REGISTER, json=new_account).status_code == 201
    original = client.post(LOGIN, json=new_account).json()
    token = client.cookies[COOKIE_NAME]
    other = {**new_account, "username": new_account["username"].lower()}
    response = client.post(REGISTER, json=other)
    assert response.status_code == 201
    assert "set-cookie" not in response.headers
    assert client.cookies[COOKIE_NAME] == token
    assert client.get(ME).json() == original


def test_register_disabled(client, credentials):
    set_disabled(credentials["username"])
    response = client.post(
        REGISTER,
        json={"username": " " + credentials["username"], "password": uuid4().hex},
    )
    assert response.status_code == 409
    assert response.json()["code"] == "USERNAME_TAKEN"
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == credentials["username"]))
        assert not user.is_active
        assert verify_password(user.password_hash, credentials["password"])


def test_concurrent_registration(client, new_account):
    ready = Barrier(2)

    def submit(password):
        with TestClient(app, headers={"Origin": ORIGIN}) as browser:
            ready.wait(timeout=5)
            return browser.post(
                REGISTER, json={**new_account, "password": password}
            ).status_code

    passwords = [uuid4().hex, uuid4().hex]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(submit, passwords))
    assert sorted(results) == [201, 409]
    with SessionLocal() as db:
        user = db.scalars(
            select(User).where(User.username == new_account["username"])
        ).one()
        assert verify_password(user.password_hash, passwords[results.index(201)])


def test_registration_limits(client, new_account, monkeypatch):
    now = monotonic()
    monkeypatch.setattr(router, "monotonic", lambda: now)
    del client.headers["Origin"]
    assert client.post(REGISTER, json=new_account).status_code == 403
    client.headers["Origin"] = "https://other.invalid"
    assert client.post(REGISTER, json=new_account).status_code == 403
    client.headers["Origin"] = ORIGIN
    for _ in range(5):
        assert client.post(REGISTER, json={}).status_code == 422
    assert client.post(REGISTER, json=new_account).status_code == 429
    assert client.post(LOGIN, json={}).status_code == 422
    now += 60
    assert client.post(REGISTER, json=new_account).status_code == 201


def test_registration_failure(client, new_account, monkeypatch):
    def fail_after_insert(*args):
        original(*args)
        raise IntegrityError(None, None, Exception("other constraint"))

    original = service.insert_user
    with monkeypatch.context() as patch:
        patch.setattr(service, "insert_user", fail_after_insert)
        response = client.post(REGISTER, json=new_account)
    assert response.status_code == 503
    assert response.json()["code"] == "SERVICE_UNAVAILABLE"
    assert client.post(REGISTER, json=new_account).status_code == 201


def test_cli_registration(client, new_account, monkeypatch):
    monkeypatch.setattr(sys, "argv", ["create_user", new_account["username"]])
    monkeypatch.setattr(
        sys, "stdin", StringIO(" " * 8 + "\n" + new_account["password"] + "\n")
    )
    with pytest.raises(SystemExit):
        create_account()
    create_account()
    assert client.post(LOGIN, json=new_account).status_code == 200
    assert client.post(REGISTER, json=new_account).status_code == 409
