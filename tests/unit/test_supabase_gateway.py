from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from backend.app.core.config import Settings
from backend.app.core.errors import SupabaseRequestError
from backend.app.services.supabase_gateway import SupabaseGateway

ADMIN_ID = "00000000-0000-0000-0000-000000000001"


class FakeResponse:
    def __init__(self, status_code: int, payload: Any) -> None:
        self.status_code = status_code
        self.payload = payload
        self.content = b"" if payload is None else b"{}"

    def json(self) -> Any:
        return self.payload


class FakeAsyncClient:
    def __init__(self, handler: Callable[..., FakeResponse], **_: Any) -> None:
        self.handler = handler
        self.calls: list[dict[str, Any]] = []

    async def __aenter__(self) -> FakeAsyncClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        return None

    async def request(
        self,
        method: str,
        url: str,
        headers: dict[str, str],
        params: dict[str, str] | None = None,
        json: Any = None,
    ):
        self.calls.append(
            {"method": method, "url": url, "headers": headers, "params": params, "json": json}
        )
        return self.handler(url, headers, params)


def configured_gateway() -> SupabaseGateway:
    return SupabaseGateway(
        Settings(
            app_env="test",
            vercel_env="",
            supabase_url="https://test-project.supabase.co",
            supabase_publishable_key="sb_publishable_test",
            http_timeout_seconds=1,
            enable_phase0_routes=False,
        )
    )


@pytest.mark.asyncio
async def test_admin_session_is_verified_with_auth_and_rls(monkeypatch) -> None:
    calls: list[dict[str, Any]] = []

    def respond(url: str, headers: dict[str, str], params: dict[str, str] | None):
        calls.append({"url": url, "headers": headers, "params": params})
        if url.endswith("/auth/v1/user"):
            return FakeResponse(200, {"id": ADMIN_ID, "email": "manager@example.test"})
        return FakeResponse(200, [{"user_id": ADMIN_ID}])

    monkeypatch.setattr(
        "backend.app.services.supabase_gateway.httpx.AsyncClient",
        lambda **kwargs: FakeAsyncClient(respond, **kwargs),
    )
    admin = await configured_gateway().verify_admin("synthetic-access-token")

    assert admin == {"user_id": ADMIN_ID, "email": "manager@example.test"}
    assert len(calls) == 2
    assert all(call["headers"]["apikey"] == "sb_publishable_test" for call in calls)
    assert all(
        call["headers"]["Authorization"] == "Bearer synthetic-access-token" for call in calls
    )


@pytest.mark.asyncio
async def test_expired_or_invalid_token_is_rejected(monkeypatch) -> None:
    def respond(*_: Any):
        return FakeResponse(401, {"message": "invalid token"})

    monkeypatch.setattr(
        "backend.app.services.supabase_gateway.httpx.AsyncClient",
        lambda **kwargs: FakeAsyncClient(respond, **kwargs),
    )
    with pytest.raises(SupabaseRequestError) as error:
        await configured_gateway().verify_admin("invalid-token")
    assert error.value.status_code == 401
    assert "invalid token" not in str(error.value)


@pytest.mark.asyncio
async def test_authenticated_non_admin_is_rejected(monkeypatch) -> None:
    def respond(url: str, *_: Any):
        if url.endswith("/auth/v1/user"):
            return FakeResponse(200, {"id": ADMIN_ID, "email": "not-admin@example.test"})
        return FakeResponse(200, [])

    monkeypatch.setattr(
        "backend.app.services.supabase_gateway.httpx.AsyncClient",
        lambda **kwargs: FakeAsyncClient(respond, **kwargs),
    )
    with pytest.raises(SupabaseRequestError) as error:
        await configured_gateway().verify_admin("synthetic-user-token")
    assert error.value.status_code == 403
