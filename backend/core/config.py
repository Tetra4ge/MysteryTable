"""Application settings loaded from backend/.env via pydantic-settings."""

from functools import lru_cache
from pathlib import Path

from pydantic import computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Typed environment configuration for the MysteryTable FastAPI service."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Note: pydantic-settings automatically loads backend/.env and OS environment
    # variables, overriding the fallback defaults below at runtime.

    # Server & CORS
    APP_ENV: str = "development"
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    CORS_ORIGINS: str = "http://localhost:3000"

    # Supabase (loaded from backend/.env)
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""

    # AI Orchestration (loaded from backend/.env)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Swiggy MCP Servers (loaded from backend/.env; no hardcoded endpoints)
    SWIGGY_MCP_TRANSPORT: str = "streamable_http"
    SWIGGY_DINEOUT_MCP_URL: str = ""
    SWIGGY_SCENES_MCP_URL: str = ""
    SWIGGY_MCP_AUTH_TOKEN: str = ""
    ENABLE_MCP_REPLAY_FALLBACK: bool = True

    # Mystery Vault Cryptography & QR Signing
    MYSTERY_VAULT_KEY: str = ""
    QR_SIGNING_SECRET: str = ""

    # Hackathon Demo Controls
    MATCH_ON_FRIDAY: bool = False
    ENABLE_DEMO_CONTROLS: bool = True
    ENABLE_DEMO_STUDENT_BYPASS: bool = True

    # Campus Gate Allowlist
    ALLOWED_CAMPUS_DOMAINS: str = (
        "campus.ac.in,bits-pilani.ac.in,iiitb.ac.in,christuniversity.in,"
        "psgtech.ac.in,cit.edu.in,kct.ac.in,skct.edu.in,amrita.edu,"
        "kongu.ac.in,kongu.edu,velalarengg.ac.in,nandhaengg.org,"
        "iiit.ac.in,uohyd.ac.in,isb.edu,cbit.ac.in,sfc.ac.in,bits-hyderabad.ac.in"
    )

    @computed_field
    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS_ORIGINS into a clean origin list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @computed_field
    @property
    def allowed_campus_domains_list(self) -> list[str]:
        """Parse comma-separated ALLOWED_CAMPUS_DOMAINS into lowercase domain names."""
        return [
            domain.strip().lower()
            for domain in self.ALLOWED_CAMPUS_DOMAINS.split(",")
            if domain.strip()
        ]

    @property
    def is_supabase_configured(self) -> bool:
        """Return True when non-placeholder Supabase URL and service key are set."""
        url = self.SUPABASE_URL.strip()
        key = self.SUPABASE_SERVICE_ROLE_KEY.strip()
        return bool(
            url
            and key
            and "your-project-ref" not in url
            and "your-supabase-service-role-key" not in key
        )

    @property
    def is_gemini_configured(self) -> bool:
        """Return True when a non-placeholder Gemini API key is configured."""
        key = self.GEMINI_API_KEY.strip()
        return bool(key and "your-gemini-api-key" not in key)


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()


settings = get_settings()
