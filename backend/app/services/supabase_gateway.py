from __future__ import annotations

from typing import Any
from urllib.parse import quote

import httpx

from backend.app.core.config import Settings, settings
from backend.app.core.errors import SupabaseNotConfigured, SupabaseRequestError


class SupabaseGateway:
    """Minimal user-scoped Supabase Auth and PostgREST client for the Phase 0 probe."""

    def __init__(self, config: Settings = settings) -> None:
        self.config = config

    def _headers(self, access_token: str | None = None) -> dict[str, str]:
        if not self.config.supabase_configured:
            raise SupabaseNotConfigured("Supabase environment variables are not configured")
        headers = {"apikey": self.config.supabase_publishable_key}
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        return headers

    async def _get(
        self,
        path: str,
        access_token: str | None = None,
        params: dict[str, str] | None = None,
    ) -> Any:
        url = f"{self.config.supabase_url}{path}"
        async with httpx.AsyncClient(timeout=self.config.http_timeout_seconds) as client:
            response = await client.get(url, headers=self._headers(access_token), params=params)
        if response.status_code >= 400:
            detail = "Supabase rejected the request"
            if response.status_code not in {401, 403}:
                try:
                    error_body = response.json()
                    detail = str(error_body.get("message", detail))[:200]
                except (ValueError, AttributeError):
                    pass
            raise SupabaseRequestError(response.status_code, detail)
        return response.json()

    async def verify_admin(self, access_token: str) -> dict[str, str]:
        user = await self._get("/auth/v1/user", access_token)
        user_id = str(user.get("id", ""))
        if not user_id:
            raise SupabaseRequestError(401, "Invalid user session")
        rows = await self._get(
            "/rest/v1/admin_users",
            access_token,
            params={"select": "user_id", "user_id": f"eq.{quote(user_id, safe='-')}"},
        )
        if not rows:
            raise SupabaseRequestError(403, "This account is not an allowed administrator")
        return {"user_id": user_id, "email": str(user.get("email", ""))}

    async def check_database(self, access_token: str) -> None:
        await self.verify_admin(access_token)
        await self._get(
            "/rest/v1/app_settings",
            access_token,
            params={"select": "key", "limit": "1"},
        )
