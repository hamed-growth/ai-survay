import httpx
import pytest

from backend.app.main import app


@pytest.mark.asyncio
async def test_public_health_is_generic_and_non_sensitive() -> None:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
    assert "supabase" not in response.text.lower()
    assert "url" not in response.text.lower()


@pytest.mark.asyncio
async def test_auth_endpoint_requires_a_bearer_token() -> None:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/api/auth/me")

    assert response.status_code == 401


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "/api/dashboard", None),
        ("POST", "/api/employees/20000000-0000-0000-0000-000000000001/interview", None),
        ("GET", "/api/exports/excel", None),
        ("GET", "/api/backup/json", None),
        ("POST", "/api/backup/validate", {"schema_version": 1, "tables": {}}),
        ("POST", "/api/backup/restore", {"confirm_phrase": "RESTORE", "backup": {}}),
    ],
)
async def test_sensitive_routes_require_admin_auth(
    method: str, path: str, body: dict[str, object] | None
) -> None:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.request(method, path, json=body)

    assert response.status_code == 401


@pytest.mark.asyncio
async def test_frontend_deep_link_uses_spa_fallback() -> None:
    from pathlib import Path

    if not Path("frontend/dist/index.html").exists():
        pytest.skip("Run the Vite build before testing the SPA fallback")

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://test"
    ) as client:
        response = await client.get("/phase0/routing-check", headers={"accept": "text/html"})

    assert response.status_code == 200
    assert 'id="root"' in response.text
