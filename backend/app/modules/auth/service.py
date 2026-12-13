import secrets
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import SESSION_SECONDS
from app.core.security import hash_password, token_digest, verify_password
from app.modules.users.models import User
from app.modules.users.repository import find_by_username, insert_user

from .models import LoginSession
from .schemas import Credentials, Registration

# Even unknown accounts incur the same password verification work.
_DUMMY = hash_password(secrets.token_hex())


def create_user(db: Session, registration: Registration) -> User | None:
    password_hash = hash_password(registration.password.get_secret_value())
    with db.begin():
        return insert_user(db, registration.username, password_hash)


def authenticate(db: Session, credentials: Credentials) -> User | None:
    user = find_by_username(db, credentials.username)
    encoded = user.password_hash if user else _DUMMY
    valid = verify_password(encoded, credentials.password.get_secret_value())
    return user if valid and user and user.is_active else None


def create_session(db: Session, user: User, previous: str | None) -> str:
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= func.now()))
    if previous:
        revoke_session(db, previous)
    db.add(
        LoginSession(
            user_id=user.id,
            token_hash=token_digest(token),
            expires_at=datetime.now(UTC) + timedelta(seconds=SESSION_SECONDS),
        )
    )
    db.commit()
    return token


def current_user(db: Session, token: str) -> User | None:
    return db.scalar(
        select(User)
        .join(LoginSession)
        .where(
            LoginSession.token_hash == token_digest(token),
            LoginSession.expires_at > func.now(),
            User.is_active,
        )
    )


def revoke_session(db: Session, token: str):
    db.execute(
        delete(LoginSession).where(LoginSession.token_hash == token_digest(token))
    )
