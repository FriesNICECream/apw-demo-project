import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / ".env")
DATABASE_URL = os.environ["DATABASE_URL"]
ALLOWED_ORIGINS = {
    url.strip()
    for url in os.getenv(
        "ALLOWED_ORIGINS", "http://localhost:3200,http://127.0.0.1:3200"
    ).split(",")
    if url.strip()
}
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
COOKIE_NAME = "apw_demo_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
