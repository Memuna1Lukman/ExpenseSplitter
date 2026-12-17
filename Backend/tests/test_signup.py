import os
import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

for key, value in {
    "DATABASE_HOSTNAME": "localhost", "DATABASE_NAME": "test", "DATABASE_USERNAME": "test",
    "DATABASE_PASSWORD": "test", "SECRET_KEY": "test", "ALGORITHM": "HS256",
    "ACCESS_TOKEN_EXPIRE_MINUTES": "30", "GEMINI_CLIENT_ID": "", "GEMINI_SECRET": "",
    "REDIRECT_URI": "http://localhost", "RESET_TOKEN_EXPIRE_MINUTES": "15",
}.items():
    os.environ.setdefault(key, value)

from raw import models, schemas
from raw.database import Base
from raw.config import Settings
from raw.routes.users import create_users


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def test_signup_duplicate_email_and_username_are_distinct(db):
    create_users(schemas.UserCreate(username="first", email="first@example.com", password="StrongPass1"), db)

    with pytest.raises(HTTPException, match="email"):
        create_users(schemas.UserCreate(username="different", email="first@example.com", password="StrongPass1"), db)
    with pytest.raises(HTTPException, match="username"):
        create_users(schemas.UserCreate(username="first", email="different@example.com", password="StrongPass1"), db)


def test_cookie_settings_require_https_for_cross_origin_production():
    with pytest.raises(ValueError):
        Settings(
            database_hostname="localhost", database_name="test", database_username="test", database_password="test",
            secret_key="secret", algorithm="HS256", access_token_expire_minutes=30,
            gemini_client_id="", gemini_secret="", redirect_uri="http://localhost", reset_token_expire_minutes=15,
            frontend_url="http://localhost:5173", secure_cookies=True, cookie_samesite="none",
        )

    production = Settings(
        database_hostname="localhost", database_name="test", database_username="test", database_password="test",
        secret_key="secret", algorithm="HS256", access_token_expire_minutes=30,
        gemini_client_id="", gemini_secret="", redirect_uri="https://api.example.com/auth/callback", reset_token_expire_minutes=15,
        frontend_url="https://frontend.example.com", secure_cookies=True, cookie_samesite="none",
        allowed_origins="https://frontend.example.com",
    )
    assert production.secure_cookies is True
    assert production.cookie_samesite == "none"
