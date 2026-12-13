# apw-demo-project

可独立启动的中文 Web 应用。支持自助注册、账号登录、会话恢复、敬请期待页和退出。无需 APW、Docker 或外部认证服务。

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

将 backend/.env 中的 PASSWORD 替换成角色密码，特殊字符需要 URL 编码。不要提交环境文件。安装依赖并迁移开发库。

```sh
pnpm --dir frontend install --frozen-lockfile
pnpm --dir e2e install --frozen-lockfile
cd backend
uv sync --locked
uv run alembic upgrade head
```

### 启动与停止

在两个终端分别执行以下命令。按 Ctrl+C 停止对应服务。

```sh
cd backend && uv run uvicorn app.main:app --host 127.0.0.1 --port 8900
```

```sh
pnpm --dir frontend dev
```

打开 [登录页](http://localhost:3200/login)，点击「立即注册」进入[注册页](http://localhost:3200/register)。创建账号后返回登录页，使用新账号登录。也可在 backend 目录运行 `uv run python -m app.create_user demo` 交互建号。

页面通过 Next.js 同源代理调用后端。可查阅[接口文档](http://127.0.0.1:8900/docs)。交互式写请求应从受信任的前端来源发起。不要在同一次登录中混用 localhost 和 127.0.0.1。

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

## 在另一套 APW 中恢复业务图

代码可独立运行。使用兼容 APW Local v1.0.0 的工作台时，项目知识随 Git 保存在 [.project-knowledge](.project-knowledge/manifest.yaml)，无需绑定固定端口。

1. 使用同一个 APW 数据库时直接选择已保存的项目。使用新库时，在新项目中导入并扫描本仓库，保持功能、流程及人工关系为空。已有内容的项目请另建空项目，避免覆盖。
2. 打开「知识同步」→「导入重建」，选本仓库并预览差异，将逻辑仓库 `apw-demo-project` 映射到当前副本。改名后可手动选择。再次预览，检查通过后点「确认导入空项目」。
3. 在「功能树」检查用户认证、首页两个领域和五项功能。在「流程设计」查看用户注册流程、用户登录流程、登录状态校验和退出登录。搜索 `create_user`，选中认证服务中的同名函数，在「影响分析」→「当前资产」核对用户注册及其流程。用 `test_concurrent_registration` 复核测试关联。空项目恢复后重新预览导出应显示 11 个文件一致。

普通代码重扫不会导入知识。知识包不包含数据库备份、任务执行与审计历史。需求和流程变更后先预览导出，复核差异后再写入和提交。
