# apw-demo-project

可独立启动的中文 Web 应用。首版支持账号登录、会话恢复、敬请期待页和退出。无需 APW、Docker 或外部认证服务。

## 本地运行

使用 Node 20.20.2、pnpm 10、uv、Python 3.14、PostgreSQL 16。以下命令从仓库根目录执行。已完成初始化的环境可直接启动两个服务。

### 首次配置

为项目准备一个普通 PostgreSQL 登录角色和两个独立数据库。仅在名称未占用的新环境执行，使用有建库和建角色权限的本机账户。

```sh
createuser -h 127.0.0.1 -P apw_demo_app
createdb -h 127.0.0.1 -O apw_demo_app apw_demo_dev
createdb -h 127.0.0.1 -O apw_demo_app apw_demo_test
cp backend/.env.example backend/.env
chmod 600 backend/.env
```

将 backend/.env 中的 PASSWORD 替换成角色密码，特殊字符需要 URL 编码。不要提交环境文件。安装依赖、迁移开发库并交互创建账号。

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir e2e install --frozen-lockfile
cd backend
uv sync --locked
uv run alembic upgrade head
uv run python -m app.create_user demo
```

### 启动与停止

在两个终端分别执行以下命令。按 Ctrl+C 停止对应服务。

```sh
cd backend && uv run uvicorn app.main:app --host 127.0.0.1 --port 8900
```

```sh
pnpm --dir frontend dev
```

打开 [登录页](http://localhost:3200/login) 或 [接口文档](http://127.0.0.1:8900/docs)。页面通过 Next.js 同源代理调用后端。交互式写请求应从受信任的前端来源发起。不要在同一次登录中混用 localhost 和 127.0.0.1。

## 验证

停止本项目的服务后执行。测试会修改专用的 apw_demo_test，勿在其中保留业务数据。浏览器测试会生成随机账号并临时启动两个服务。已安装对应 Chromium 时可跳过安装浏览器。

```sh
(cd backend && uv run pytest -q)
pnpm --dir frontend build
pnpm --dir frontend typecheck
pnpm --dir e2e exec playwright install chromium
backend/.venv/bin/python scripts/browser_test.py
```

[功能、规则与流程](docs/auth.md) · [协作约定](AGENTS.md)
