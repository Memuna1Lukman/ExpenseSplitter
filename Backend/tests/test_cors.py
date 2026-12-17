def test_cors_uses_configured_origins():
    from raw.main import app
    from raw.config import settings
    cors = next(m for m in app.user_middleware if m.cls.__name__ == "CORSMiddleware")
    assert cors.kwargs["allow_origins"] == [item.strip() for item in settings.allowed_origins.split(",") if item.strip()]
    assert cors.kwargs["allow_credentials"] is True
