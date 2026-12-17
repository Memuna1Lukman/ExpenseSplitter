import os
from pathlib import Path

for key, value in {
    "DATABASE_HOSTNAME": "localhost",
    "DATABASE_NAME": "test",
    "DATABASE_USERNAME": "test",
    "DATABASE_PASSWORD": "test",
    "DATABASE_PORT": "5432",
    "SECRET_KEY": "test-secret-key",
    "ALGORITHM": "HS256",
    "ACCESS_TOKEN_EXPIRE_MINUTES": "30",
    "RESET_TOKEN_EXPIRE_MINUTES": "15",
    "GEMINI_CLIENT_ID": "",
    "GEMINI_SECRET": "",
    "REDIRECT_URI": "http://localhost:8000/auth/callback",
}.items():
    os.environ.setdefault(key, value)

import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
