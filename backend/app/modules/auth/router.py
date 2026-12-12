from collections import deque
from threading import Lock
from time import monotonic
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core.config import ALLOWED_ORIGINS, COOKIE_NAME, COOKIE_SECURE, SESSION_SECONDS
from app.db.session import get_db

from .schemas import Credentials, ErrorResponse, PublicUser
from .service import authenticate, create_session, current_user, revoke_session

router = APIRouter(
    prefix="/auth",
    tags=["认证"],
    responses={status: {"model": ErrorResponse} for status in (401, 403, 422, 429)},
)
Database = Annotated[Session, Depends(get_db)]


class AuthError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status = status
        self.code = code
        self.message = message


def require_origin(request: Request):
    if request.headers.get("origin") not in ALLOWED_ORIGINS:
        raise AuthError(403, "INVALID_ORIGIN", "请求来源无效")


# Per-process, sliding window for the local single-worker deployment.
_attempts: dict[str, deque[float]] = {}
_lock = Lock()


def limit_login(request: Request):
    address = request.client.host if request.client else "unknown"
    with _lock:
        now = monotonic()
        for key in list(_attempts):
            if _attempts[key][-1] <= now - 60:
                del _attempts[key]
        attempts = _attempts.setdefault(address, deque())
        while attempts and attempts[0] <= now - 60:
            attempts.popleft()
        if len(attempts) >= 30:
            raise AuthError(429, "RATE_LIMITED", "尝试过于频繁，请稍后再试")
        attempts.append(now)


@router.post("/login", dependencies=[Depends(require_origin), Depends(limit_login)])
def login(
    credentials: Credentials, request: Request, response: Response, db: Database
) -> PublicUser:
    user = authenticate(db, credentials)
    if not user:
        raise AuthError(401, "INVALID_CREDENTIALS", "用户名或密码错误")
    token = create_session(db, user, request.cookies.get(COOKIE_NAME))
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
    )
    return PublicUser.model_validate(user)


@router.get("/me")
def me(request: Request, db: Database) -> PublicUser:
    token = request.cookies.get(COOKIE_NAME)
    user = current_user(db, token) if token else None
    if not user:
        raise AuthError(401, "UNAUTHENTICATED", "请先登录")
    return PublicUser.model_validate(user)


@router.post("/logout", dependencies=[Depends(require_origin)], status_code=204)
def logout(request: Request, response: Response, db: Database):
    token = request.cookies.get(COOKIE_NAME)
    if token:
        revoke_session(db, token)
        db.commit()
    response.delete_cookie(
        COOKIE_NAME, httponly=True, samesite="lax", secure=COOKIE_SECURE
    )
