import logging
import secrets
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy import text
from .config import settings
from . import models
from .database import engine
from .routes import auth, users, groups, expenses, payments, invites, friends
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
logger = logging.getLogger("expensesplitter")
settings_origins = [item.strip() for item in settings.allowed_origins.split(",") if item.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173","https://expense-splitter-bv44.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def greet():
    return {"service": "ExpenseSplitter", "status": "ok"}


@app.get("/health/live")
def liveness():
    return {"status": "ok"}


@app.get("/health/ready")
def readiness():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        logger.error("readiness check failed", exc_info=exc)
        return JSONResponse(status_code=503, content={"status": "not_ready"})
    return {"status": "ready"}


@app.middleware("http")
async def csrf_protection(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.cookies.get("access_token"):
        exempt = {"/auth/login", "/auth/logout", "/users/", "/auth/forgot-password", "/auth/reset-password", "/auth/send-otp", "/auth/verify-otp"}
        if request.url.path not in exempt:
            cookie_token = request.cookies.get(settings.csrf_cookie_name)
            header_token = request.headers.get("X-CSRF-Token")
            if not cookie_token or not header_token or not secrets.compare_digest(cookie_token, header_token):
                return JSONResponse(status_code=403, content={"detail": "CSRF validation failed"})
    return await call_next(request)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(groups.router)
app.include_router(expenses.router)
app.include_router(payments.router)
app.include_router(invites.router)
app.include_router(friends.router)
