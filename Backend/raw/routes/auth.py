import urllib.parse
import secrets
from datetime import datetime, timedelta, timezone
import httpx
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, Depends, status, APIRouter, Response, BackgroundTasks, Request, Cookie
from fastapi.responses import RedirectResponse
from pydantic import EmailStr, TypeAdapter, ValidationError
from fastapi.security.oauth2 import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from .. import models, utils, schemas, oauth
from ..database import get_db, redis_client
from ..config import settings
from ..email import email_configured, send_email

router = APIRouter(
    tags=["Authentication"],
    prefix="/auth"
)


def _google_username(display_name: str, email: str, db: Session) -> str:
    """Keep the display name, adding a deterministic readable suffix on collision."""
    import re
    base = re.sub(r"\s+", " ", (display_name or "").strip()) or email.split("@", 1)[0]
    base = base[:80] or "google-user"
    candidate = base
    suffix = 2
    while db.query(models.Users.id).filter(models.Users.username == candidate).first():
        suffix_text = f" ({suffix})"
        candidate = f"{base[:80 - len(suffix_text)]}{suffix_text}"
        suffix += 1
    return candidate


def _set_session_cookies(response: Response, user: models.Users) -> tuple[str, str]:
    access_token = oauth.create_token(data={"owner_id": user.id, "auth_version": user.auth_version})
    csrf_token = secrets.token_urlsafe(32)
    cookie_kwargs = {
        "secure": settings.secure_cookies,
        "samesite": settings.cookie_samesite,
        "max_age": settings.access_token_expire_minutes * 60,
    }
    response.set_cookie(key="access_token", value=f"Bearer {access_token}", httponly=True, **cookie_kwargs)
    response.set_cookie(key=settings.csrf_cookie_name, value=csrf_token, httponly=False, **cookie_kwargs)
    return access_token, csrf_token


@router.get("/csrf")
def csrf_token(response: Response, csrf_cookie: str | None = Cookie(default=None, alias=settings.csrf_cookie_name)):
    token = csrf_cookie or secrets.token_urlsafe(32)
    response.set_cookie(key=settings.csrf_cookie_name, value=token, httponly=False, secure=settings.secure_cookies, samesite=settings.cookie_samesite, max_age=settings.access_token_expire_minutes * 60)
    return {"csrf_token": token}


@router.post("/login")
async def login_user(
    request: Request,
    response: Response,
    db: Session = Depends(get_db)
):
    content_type = request.headers.get("content-type", "")
    username = None
    password = None

    if "application/json" in content_type:
        body = await request.json()
        username = body.get("username") or body.get("email")
        password = body.get("password")
    else:
        form = await request.form()
        username = form.get("username") or form.get("email")
        password = form.get("password")

    if not username or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email/username and password are required"
        )

    check_user = db.query(models.Users).filter(
        (models.Users.email == username) | (models.Users.username == username)
    ).first()
    if not check_user:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid Credentials")

    now = datetime.now(timezone.utc)
    if check_user.locked_until and check_user.locked_until > now:
        raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")
    is_valid_password = bool(check_user.password) and utils.verify_password(password, check_user.password)
    if not is_valid_password:
        check_user.failed_login_attempts += 1
        if check_user.failed_login_attempts >= 5:
            check_user.locked_until = now + timedelta(minutes=15)
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid Credentials")

    check_user.failed_login_attempts = 0
    check_user.locked_until = None
    db.commit()
    _, csrf_token = _set_session_cookies(response, check_user)

    return {
        "message": "Login successful",
        "csrf_token": csrf_token,
        "user": {
            "id": check_user.id,
            "email": check_user.email,
            "username": check_user.username
        }
    }


@router.post("/logout")
def logout_user(response: Response):
    response.set_cookie(
        key="access_token",
        value="",
        httponly=True,
        secure=settings.secure_cookies,
        samesite=settings.cookie_samesite,
        max_age=0
    )
    response.set_cookie(key=settings.csrf_cookie_name, value="", httponly=False, secure=settings.secure_cookies, samesite=settings.cookie_samesite, max_age=0)
    return {"message": "Logout successful"}


@router.post("/logout-everywhere")
def logout_everywhere(response: Response, db: Session = Depends(get_db), current_user: models.Users = Depends(oauth.get_current_user)):
    current_user.auth_version += 1
    db.commit()
    logout_user(response)
    return {"message": "All sessions revoked"}


@router.get("/google/login")
def google_login(response: Response, db: Session = Depends(get_db)):
    state_value = secrets.token_urlsafe(32)
    db.add(models.OAuthState(value=state_value, expires_at=datetime.now(timezone.utc) + timedelta(minutes=5)))
    db.commit()
    params = {
        "client_id": settings.gemini_client_id,
        "redirect_uri": settings.redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "offline",
        "prompt": "consent",
        "state": state_value,
    }
    google_url = f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"
    redirect = RedirectResponse(url=google_url)
    redirect.set_cookie("oauth_state", state_value, httponly=True, secure=settings.secure_cookies, samesite=settings.cookie_samesite, max_age=300)
    return redirect


@router.get("/callback")
async def login_with_google(
    response: Response,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    oauth_state: str | None = Cookie(default=None),
    db: Session = Depends(get_db)
):
    invalid_state = HTTPException(status_code=400, detail="Invalid or expired OAuth state")
    if not state or not oauth_state or not secrets.compare_digest(state, oauth_state):
        raise invalid_state
    stored_state = db.query(models.OAuthState).filter(models.OAuthState.value == state).with_for_update().first()
    if not stored_state or stored_state.used_at or stored_state.expires_at <= datetime.now(timezone.utc):
        raise invalid_state
    stored_state.used_at = datetime.now(timezone.utc)
    db.commit()
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Google auth error: {error}")
    if not code:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Authorization code missing")

    async with httpx.AsyncClient(timeout=20.0) as client:
        # A. Exchange code for access token
        token_res = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": settings.gemini_client_id,
                "client_secret": settings.gemini_secret,
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": settings.redirect_uri,
            }
        )
        if token_res.status_code != 200:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to retrieve token from Google")
        
        google_tokens = token_res.json()
        google_access_token = google_tokens.get("access_token")

        # B. Fetch Google user profile
        user_res = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {google_access_token}"},
        )
        if user_res.status_code != 200:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to retrieve user profile from Google")
        
        user_info = user_res.json()
        email = user_info.get("email")
        if not user_info.get("verified_email") or not email:
            raise HTTPException(status_code=400, detail="Google did not verify this email address")
        try:
            email = str(TypeAdapter(EmailStr).validate_python(email))
        except ValidationError as exc:
            raise HTTPException(status_code=400, detail="Google returned an invalid email address") from exc
        display_name = user_info.get("name") or user_info.get("given_name") or email.split("@", 1)[0]
        if not _google_username(display_name, email, db):
            raise HTTPException(status_code=400, detail="Google account has no usable display name")

        # C. Find or create user
        check_user = db.query(models.Users).filter(models.Users.email == email).first()
        if not check_user:
            random_raw_password = secrets.token_urlsafe(32)
            random_password = utils.get_password_hash(random_raw_password)
            for attempt in range(3):
                try:
                    # The pre-check makes normal sign-ins readable; the unique
                    # database constraint remains the authority if two OAuth
                    # callbacks choose the same name concurrently.
                    check_user = models.Users(email=email, username=_google_username(display_name, email, db), password=random_password)
                    db.add(check_user)
                    db.commit()
                    db.refresh(check_user)
                    break
                except IntegrityError:
                    db.rollback()
                    check_user = db.query(models.Users).filter(models.Users.email == email).first()
                    if check_user:
                        break
                    if attempt == 2:
                        raise HTTPException(status_code=409, detail="Could not create a unique Google account username")

    # D. Issue session cookie
    redirect = RedirectResponse(url=f"{settings.frontend_url.rstrip('/')}/dashboard", status_code=303)
    redirect.delete_cookie("oauth_state", secure=settings.secure_cookies, samesite=settings.cookie_samesite)
    _, csrf_token = _set_session_cookies(redirect, check_user)
    return redirect


# --- PASSWORD RESET FLOW ---

@router.post("/forgot-password")
def forgot_password(
    body: schemas.PasswordResetRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    generic = {"message": "If the account exists, a password reset email has been sent."}
    if not email_configured():
        raise HTTPException(status_code=503, detail="Password reset email delivery is not configured")
    user = db.query(models.Users).filter(models.Users.email == str(body.email)).first()
    if not user:
        return generic
    now = datetime.now(timezone.utc)
    recent = db.query(models.PasswordResetToken).filter(models.PasswordResetToken.user_id == user.id, models.PasswordResetToken.created_at >= now - timedelta(seconds=settings.email_rate_limit_seconds)).first()
    if recent:
        raise HTTPException(status_code=429, detail="Please wait before requesting another reset email")
    raw_token = secrets.token_urlsafe(32)
    token = models.PasswordResetToken(user_id=user.id, token_hash=utils.hash_otp(raw_token), expires_at=now + timedelta(minutes=settings.reset_token_expire_minutes))
    db.add(token)
    db.commit()
    try:
        separator = "&" if "?" in settings.password_reset_url else "?"
        reset_link = f"{settings.password_reset_url}{separator}token={urllib.parse.quote(raw_token)}"
        send_email(str(user.email), "Reset your ExpenseSplitter password", f"Reset your password: {reset_link}")
    except Exception as exc:
        db.delete(token)
        db.commit()
        raise HTTPException(status_code=503, detail="Password reset email delivery failed") from exc
    return generic


@router.post("/reset-password")
def reset_password(
    body: schemas.PasswordResetSubmit,
    db: Session = Depends(get_db)
):
    invalid_token_exception = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired password reset token"
    )
    now = datetime.now(timezone.utc)
    candidates = db.query(models.PasswordResetToken).filter(models.PasswordResetToken.used_at.is_(None), models.PasswordResetToken.expires_at > now).all()
    token = next((item for item in candidates if utils.verify_otp(body.token, item.token_hash)), None)
    if not token:
        raise invalid_token_exception
    token.used_at = now
    user = db.query(models.Users).filter(models.Users.id == token.user_id).with_for_update().first()
    user.password = utils.get_password_hash(body.new_password)
    user.auth_version += 1
    db.add(user)
    db.commit()

    return {"message": "Password updated successfully"}


# --- OTP VERIFICATION FLOW ---

@router.post("/send-otp")
async def send_otp(
    body: schemas.OTPRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    generic = {"message": "If the account exists, an OTP has been sent."}
    if not email_configured():
        raise HTTPException(status_code=503, detail="Email delivery is not configured")
    user = db.query(models.Users).filter(models.Users.email == body.email).first()
    if not user:
        return generic

    plain_otp = utils.generate_otp()
    hashed_otp = utils.hash_otp(plain_otp)
    now = datetime.now(timezone.utc)
    recent = db.query(models.OTPChallenge).filter(models.OTPChallenge.email == str(body.email), models.OTPChallenge.created_at >= now - timedelta(seconds=settings.email_rate_limit_seconds), models.OTPChallenge.used_at.is_(None)).first()
    if recent:
        raise HTTPException(status_code=429, detail="Please wait before requesting another OTP")
    challenge = models.OTPChallenge(email=str(body.email), code_hash=hashed_otp, expires_at=now + timedelta(minutes=5))
    db.add(challenge)
    db.commit()
    try:
        send_email(str(body.email), "Your ExpenseSplitter verification code", f"Your verification code is {plain_otp}. It expires in 5 minutes.")
    except Exception as exc:
        db.delete(challenge)
        db.commit()
        raise HTTPException(status_code=503, detail="Email delivery failed") from exc
    return generic


@router.post("/verify-otp")
async def verify_otp(
    body: schemas.OTPVerify,
    db: Session = Depends(get_db)
):
    challenge = db.query(models.OTPChallenge).filter(models.OTPChallenge.email == str(body.email), models.OTPChallenge.used_at.is_(None), models.OTPChallenge.expires_at > datetime.now(timezone.utc)).order_by(models.OTPChallenge.created_at.desc()).first()
    if not challenge:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP has expired or was never requested"
        )

    is_valid = utils.verify_otp_hash(body.otp, challenge.code_hash)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP code"
        )

    challenge.used_at = datetime.now(timezone.utc)
    db.commit()

    user = db.query(models.Users).filter(models.Users.email == body.email).first()
    return {"message": "OTP verified", "user_id": user.id if user else None}
