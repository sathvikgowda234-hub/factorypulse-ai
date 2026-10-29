import os
from datetime import datetime, timezone

def utc_now() -> datetime:
    """Return naive UTC datetime (Python 3.12+ / 3.14 compatible, no deprecation warning)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)

class Settings:
    PROJECT_NAME: str = "FactoryPulse AI"
    TAGLINE: str = "Connecting physical production with trusted enterprise records"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "factorypulse-super-secret-production-key-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./factorypulse.db")
    CORS_ORIGINS: list = ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "http://localhost:8000"]
    SIMULATION_TICK_SECONDS: float = 2.0
    DATA_QUALITY_TOLERANCE_PCT: float = 3.0  # Default discrepancy tolerance %

settings = Settings()
