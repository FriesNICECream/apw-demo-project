"""Run the built UI against a disposable account on the local test database."""

import os
import secrets
import socket
import subprocess
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

from dotenv import dotenv_values
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
BIN = BACKEND / ".venv/bin"


@contextmanager
def serve(command, cwd, env, url):
    process = subprocess.Popen(command, cwd=cwd, env=env)
    try:
        for _ in range(100):
            if process.poll() is not None:
                raise RuntimeError(f"启动失败 {url}")
            try:
                with urlopen(url, timeout=2) as response:
                    if response.status == 200:
                        break
            except (URLError, TimeoutError):
                pass
            time.sleep(0.2)
        else:
            raise TimeoutError(url)
        yield
    finally:
        process.terminate()
        try:
            process.wait(5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def main():
    config = dotenv_values(BACKEND / ".env")
    test = config["TEST_DATABASE_URL"]
    url = make_url(test)
    if (
        url.database != "apw_demo_test"
        or url.host not in {"localhost", "127.0.0.1"}
        or url.database == make_url(config["DATABASE_URL"]).database
    ):
        raise ValueError("仅可使用独立的本地 apw_demo_test 库")
    for port in (3200, 8900):
        with socket.socket() as sock:
            if sock.connect_ex(("127.0.0.1", port)) == 0:
                raise RuntimeError(f"请先停止端口 {port} 上的服务")
    api = dict(os.environ, DATABASE_URL=test)
    username = f"browser_{secrets.token_hex(6)}"
    password = secrets.token_hex(16)
    subprocess.run(
        [BIN / "alembic", "upgrade", "head"], cwd=BACKEND, env=api, check=True
    )
    subprocess.run(
        [BIN / "python", "-m", "app.create_user", username],
        input=password + "\n",
        text=True,
        cwd=BACKEND,
        env=api,
        check=True,
    )
    with (
        serve(
            [BIN / "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8900"],
            BACKEND,
            api,
            "http://127.0.0.1:8900/openapi.json",
        ),
        serve(
            [
                "node",
                "node_modules/next/dist/bin/next",
                "start",
                "-H",
                "127.0.0.1",
                "-p",
                "3200",
            ],
            ROOT / "frontend",
            os.environ,
            "http://127.0.0.1:3200/login",
        ),
    ):
        subprocess.run(
            ["pnpm", "test"],
            cwd=ROOT / "e2e",
            check=True,
            env=dict(os.environ, E2E_USERNAME=username, E2E_PASSWORD=password),
        )


if __name__ == "__main__":
    main()
