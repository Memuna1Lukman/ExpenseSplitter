from .config import settings
from fastapi import Depends, HTTPException, status
from fastapi.security import APIKeyCookie, HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from .database import get_db
from sqlalchemy.orm import Session
from . import models, schemas
from datetime import timedelta, datetime, timezone


oauth2_scheme = APIKeyCookie(name="access_token", auto_error=False)
http_bearer = HTTPBearer(auto_error=False)


SECRET_KEY = settings.secret_key

ALGORITHM = settings.algorithm

ACCESS_TOKEN_EXPIRE_MINUTES = settings.access_token_expire_minutes


def create_token(data: dict):
    to_encode = data.copy()

    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode.update({'exp': expire})

    encode_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

    return encode_jwt


def verify_token(token: str, credential_exception):
    try:
        # Strip the "Bearer " prefix if it was included in the cookie string
        if token.startswith("Bearer "):
            token = token.replace("Bearer ", "")
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        id: str = payload.get("owner_id")
        if id is None:
            raise credential_exception
        token_version = payload.get("auth_version")
        if not isinstance(token_version, int):
            raise credential_exception
        token_data = schemas.TokenData(id=id, auth_version=token_version)

    except JWTError as e:
        raise credential_exception

    return token_data

# The dependency reads from Authorization header or cookie
def get_current_user(
    token_cookie: str = Depends(oauth2_scheme),
    auth_header: HTTPAuthorizationCredentials = Depends(http_bearer),
    db: Session = Depends(get_db)
):
    credential_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"}
    )
    token = None
    if auth_header and auth_header.credentials:
        token = auth_header.credentials
    elif token_cookie:
        token = token_cookie

    if not token:
        raise credential_exception
    token = verify_token(token, credential_exception)
    user = db.query(models.Users).filter(models.Users.id == token.id).first()
    if user is None:
        raise credential_exception
    if user.auth_version != token.auth_version:
        raise credential_exception
    return user


# this is my first time of learning how to reset a password
def create_password_rest_token(email:str):
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.reset_token_expire_minutes)
    to_encode = {
        "sub":email,
        "scope": "password_reset",
        "exp": expire
    }
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_password_reset_token(email: str):
    return create_password_rest_token(email)


def verify_reset_password(token:str,credential_exception):
    try:
        payload=jwt.decode(token,SECRET_KEY,algorithms=[ALGORITHM])
        email :str  = payload.get("sub")
        scope: str = payload.get("scope")
        # Verify scope to prevent access tokens from being used for password resets

        if email is None or scope != "password_reset":
           raise credential_exception
        return email
    except JWTError:
        raise credential_exception


def verify_password_reset_token(token: str, credential_exception):
    return verify_reset_password(token, credential_exception)
