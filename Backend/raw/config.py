from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_hostname:str
    database_name: str
    database_username: str = ""
    database_password: str = ""
    database_port: str = "5432"
    secret_key: str
    algorithm: str
    access_token_expire_minutes:int
    gemini_client_id:str
    gemini_secret:str
    redirect_uri: str = Field(validation_alias=AliasChoices("REDIRECT_URI", "REDIRECT_URL"))
    reset_token_expire_minutes:int
    redis_url: str = "redis://localhost:6379"
    frontend_url: str = "http://localhost:5173"
    secure_cookies: bool = False
    cookie_samesite: str = "lax"
    upload_dir: str = "./uploads"
    allowed_origins: str = "http://localhost:5173,http://localhost:3000"
    csrf_cookie_name: str = "csrf_token"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_use_tls: bool = True
    password_reset_url: str = "http://localhost:5173/auth?mode=reset"
    email_rate_limit_seconds: int = 60
    model_config = SettingsConfigDict(env_file='.env', populate_by_name=True)

    @model_validator(mode="after")
    def validate_database_credentials(self):
        if not self.database_hostname.startswith("postgresql://") and (not self.database_username or not self.database_password):
            raise ValueError("DATABASE_USERNAME and DATABASE_PASSWORD are required unless DATABASE_HOSTNAME is a PostgreSQL URL")
        return self

    @model_validator(mode="after")
    def validate_cookie_settings(self):
        self.cookie_samesite = self.cookie_samesite.lower()
        if self.cookie_samesite not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be lax, strict, or none")
        if self.cookie_samesite == "none" and not self.secure_cookies:
            raise ValueError("COOKIE_SAMESITE=none requires SECURE_COOKIES=true")
        if self.secure_cookies and not self.frontend_url.startswith("https://"):
            raise ValueError("SECURE_COOKIES=true requires an HTTPS FRONTEND_URL")
        return self






settings = Settings()
