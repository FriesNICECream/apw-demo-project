from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.modules.auth.router import AuthError, router

app = FastAPI(title="用户认证")
app.include_router(router, prefix="/api/v1")


@app.middleware("http")
async def no_cache(request: Request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(AuthError)
async def auth_error(request: Request, exc: AuthError):
    return JSONResponse(
        {"code": exc.code, "message": exc.message}, status_code=exc.status
    )


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError):
    return JSONResponse(
        {"code": "INVALID_INPUT", "message": "请检查用户名和密码格式"}, status_code=422
    )


@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, exc: SQLAlchemyError):
    return JSONResponse(
        {"code": "SERVICE_UNAVAILABLE", "message": "服务暂不可用，请稍后重试"},
        status_code=503,
    )
