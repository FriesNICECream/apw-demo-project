import os
from pathlib import Path

from alembic import command
from alembic.config import Config
from dotenv import load_dotenv
from sqlalchemy.engine import make_url

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
test_url = os.environ["TEST_DATABASE_URL"]
if make_url(test_url).database != "apw_demo_test":
    raise RuntimeError("Tests require apw_demo_test")
os.environ["DATABASE_URL"] = test_url
os.environ["COOKIE_SECURE"] = "false"
os.environ["ALLOWED_ORIGINS"] = "http://localhost:3200"


def pytest_sessionstart(session):
    from app.db.session import engine

    if engine.url.database != "apw_demo_test":
        raise RuntimeError("Unsafe database")
    command.upgrade(Config("alembic.ini"), "head")
