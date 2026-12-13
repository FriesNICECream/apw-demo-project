from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .models import User


def insert_user(db: Session, username: str, password_hash: str) -> User | None:
    # Only a username collision returns no row, even with concurrent inserts.
    return db.scalar(
        insert(User)
        .values(username=username, password_hash=password_hash)
        .on_conflict_do_nothing(index_elements=[User.username])
        .returning(User)
    )


def find_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username))
