import argparse
import sys
from getpass import getpass

from pydantic import ValidationError

from app.db.session import SessionLocal
from app.modules.auth.schemas import Registration
from app.modules.auth.service import create_user


def main():
    parser = argparse.ArgumentParser(description="创建登录账号")
    parser.add_argument("username")
    args = parser.parse_args()
    password = (
        getpass("密码: ") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\r\n")
    )
    try:
        credentials = Registration(username=args.username, password=password)
    except ValidationError:
        parser.error("用户名应为 1–64 个字符，密码长度应为 8–1024 且不能全为空白。")
    with SessionLocal() as db:
        if create_user(db, credentials) is None:
            parser.error("用户名已存在。")
    print("账号已创建。")


if __name__ == "__main__":
    main()
