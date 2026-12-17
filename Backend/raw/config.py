from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings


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
    upload_dir: str = "./uploads"
    allowed_origins: str = "http://localhost:5173,http://localhost:3000"
    csrf_cookie_name: str = "csrf_token"
    model_config = {'env_file': '.env'}

    @model_validator(mode="after")
    def validate_database_credentials(self):
        if not self.database_hostname.startswith("postgresql://") and (not self.database_username or not self.database_password):
            raise ValueError("DATABASE_USERNAME and DATABASE_PASSWORD are required unless DATABASE_HOSTNAME is a PostgreSQL URL")
        return self






settings = Settings()
