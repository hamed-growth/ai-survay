from __future__ import annotations

import asyncio
from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID

import httpx
import pytest

from backend.app.api import dependencies, domain_routes
from backend.app.main import app

ADMIN_CONTEXT = {
    "user_id": str(UUID(int=9999)),
    "email": "admin@example.test",
    "access_token": "test-token",
}
SERVICE_ID = str(UUID(int=8001))


@contextmanager
def admin_context() -> Iterator[None]:
    app.dependency_overrides[dependencies.get_admin_context] = lambda: ADMIN_CONTEXT
    try:
        yield
    finally:
        app.dependency_overrides.pop(dependencies.get_admin_context, None)


@pytest.mark.asyncio
async def test_reference_data_requests_all_master_tables_concurrently_and_preserves_keys(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    active_requests = 0
    maximum_concurrent_requests = 0

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        nonlocal active_requests, maximum_concurrent_requests
        active_requests += 1
        maximum_concurrent_requests = max(maximum_concurrent_requests, active_requests)
        await asyncio.sleep(0)
        active_requests -= 1
        return [{"table": path.rsplit("/", 1)[-1], "token": access_token}]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/reference")

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "departments",
        "job_titles",
        "categories",
        "services",
        "features",
        "plans",
        "purposes",
    }
    assert body["services"] == [{"table": "ai_services", "token": "test-token"}]
    assert maximum_concurrent_requests == 7


@pytest.mark.asyncio
async def test_create_master_service_maps_fields_and_normalizes_persian_name(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, str, object]] = []

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        calls.append((method, path, access_token, json_body))
        return [{"id": SERVICE_ID, **(json_body if isinstance(json_body, dict) else {})}]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/master/services",
                json={
                    "slug": "demo-ai",
                    "category_id": str(UUID(int=8002)),
                    "name_fa": "  سرویس   نمونه  ",
                    "name_en": "Demo AI",
                    "features_applicable": True,
                },
            )

    assert response.status_code == 201
    assert response.json()["id"] == SERVICE_ID
    assert calls == [
        (
            "POST",
            "/rest/v1/ai_services",
            "test-token",
            {
                "slug": "demo-ai",
                "category_id": str(UUID(int=8002)),
                "name_fa": "  سرویس   نمونه  ",
                "name_en": "Demo AI",
                "features_applicable": True,
                "name_key": "سرویس نمونه",
            },
        )
    ]


@pytest.mark.asyncio
async def test_unknown_master_fields_are_rejected_before_database_call(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def unexpected_request(*args: object, **kwargs: object) -> list[dict[str, object]]:
        raise AssertionError("Invalid master fields must not reach Supabase")

    monkeypatch.setattr(domain_routes.gateway, "request", unexpected_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/master/services",
                json={
                    "slug": "demo-ai",
                    "category_id": str(UUID(int=8002)),
                    "name_fa": "سرویس نمونه",
                    "name_en": "Demo AI",
                    "is_admin": True,
                },
            )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_deactivate_master_record_is_a_soft_deactivation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, str, object]] = []

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        calls.append((method, path, access_token, json_body))
        return [{"id": SERVICE_ID, "is_active": False}]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.delete(f"/api/master/services/{SERVICE_ID}")

    assert response.status_code == 200
    assert response.json() == {"id": SERVICE_ID, "is_active": False}
    assert calls == [
        (
            "PATCH",
            f"/rest/v1/ai_services?id=eq.{SERVICE_ID}",
            "test-token",
            {"is_active": False},
        )
    ]


@pytest.mark.asyncio
async def test_patch_master_data_can_reactivate_a_soft_deleted_row(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, str, object]] = []

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        calls.append((method, path, access_token, json_body))
        return [{"id": SERVICE_ID, "is_active": True}]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.patch(
                f"/api/master/services/{SERVICE_ID}", json={"is_active": True}
            )

    assert response.status_code == 200
    assert response.json()["is_active"] is True
    assert calls == [
        (
            "PATCH",
            f"/rest/v1/ai_services?id=eq.{SERVICE_ID}",
            "test-token",
            {"is_active": True},
        )
    ]
