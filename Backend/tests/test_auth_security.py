import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException, Response
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from raw import models, schemas, utils
from raw.database import Base
from raw.routes import auth


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)()
    try:
        yield session
    finally:
        session.close(); engine.dispose()


def test_password_reset_is_single_use_and_expired_tokens_fail(db, monkeypatch):
    user = models.Users(username="reset-user", email="reset@example.com", password=utils.get_password_hash("StrongPass1"))
    db.add(user); db.commit()
    sent = []
    monkeypatch.setattr(auth, "email_configured", lambda: True)
    monkeypatch.setattr(auth, "send_email", lambda recipient, subject, body: sent.append(body))
    result = auth.forgot_password(schemas.PasswordResetRequest(email=user.email), None, db)
    assert result["message"].startswith("If the account exists")
    token = sent[0].split("token=", 1)[1]
    assert auth.reset_password(schemas.PasswordResetSubmit(token=token, new_password="NewStrong1"), db)["message"]
    with pytest.raises(HTTPException):
        auth.reset_password(schemas.PasswordResetSubmit(token=token, new_password="Another1"), db)
    expired = models.PasswordResetToken(user_id=user.id, token_hash=utils.hash_otp("expired"), expires_at=datetime.now(timezone.utc) - timedelta(seconds=1))
    db.add(expired); db.commit()
    with pytest.raises(HTTPException):
        auth.reset_password(schemas.PasswordResetSubmit(token="expired", new_password="Another1"), db)


def test_google_callback_rejects_missing_mismatched_and_replayed_state(db):
    with pytest.raises(HTTPException) as missing:
        asyncio.run(auth.login_with_google(Response(), code="code", state=None, oauth_state=None, db=db))
    assert missing.value.status_code == 400
    state = models.OAuthState(value="state-value", expires_at=datetime.now(timezone.utc) + timedelta(minutes=5))
    db.add(state); db.commit()
    with pytest.raises(HTTPException):
        asyncio.run(auth.login_with_google(Response(), code="code", state="state-value", oauth_state="wrong", db=db))
    state.used_at = datetime.now(timezone.utc); db.commit()
    with pytest.raises(HTTPException):
        asyncio.run(auth.login_with_google(Response(), code="code", state="state-value", oauth_state="state-value", db=db))
