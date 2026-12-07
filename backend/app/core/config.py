from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    vercel_env: str = os.getenv("VERCEL_ENV", "")
    supabase_url: str = os.getenv("SUPABASE_URL", "").rstrip("/")
    supabase_publishable_key: str = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    http_timeout_seconds: float = float(os.getenv("SUPABASE_HTTP_TIMEOUT_SECONDS", "10"))
    enable_phase0_routes: bool = os.getenv("ENABLE_PHASE0_ROUTES", "false").lower() in {
        "1",
        "true",
        "yes",
    }

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_publishable_key)

    @property
    def is_production(self) -> bool:
        return self.app_env == "production" or self.vercel_env == "production"


settings = Settings()
