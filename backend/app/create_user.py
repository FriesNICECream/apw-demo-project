import argparse
import sys
from getpass import getpass

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.modules.auth.schemas import Credentials
from app.modules.users.models import User


def main():
    parser = argparse.ArgumentParser(description="创建登录账号")
    parser.add_argument("username")
    args = parser.parse_args()
    password = (
        getpass("密码: ") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\r\n")
    )
    try:
        credentials = Credentials(username=args.username, password=password)
    except ValidationError:
        parser.error("用户名应为 1–64 个可见字符，密码长度应为 8–1024。")
    if not password.strip() or len(password) < 8:
        parser.error("密码至少需要 8 个字符，不能全为空白。")
    with SessionLocal() as db:
        db.add(
            User(username=credentials.username, password_hash=hash_password(password))
        )
        try:
            db.commit()
        except IntegrityError:
            parser.error("用户名已存在。")
    print("账号已创建。")


if __name__ == "__main__":
    main()
