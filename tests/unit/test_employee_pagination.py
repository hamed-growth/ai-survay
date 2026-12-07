from __future__ import annotations

from uuid import UUID

import httpx
import pytest

from backend.app.api import dependencies, domain_routes
from backend.app.main import app


@pytest.mark.asyncio
async def test_employee_list_pages_past_postgrest_max_rows(monkeypatch: pytest.MonkeyPatch) -> None:
    employees = [
        {
            "id": str(UUID(int=index + 1)),
            "full_name": f"کارمند فرضی {index + 1}",
            "department_id": None,
            "job_title_id": None,
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-01T10:00:00Z",
        }
        for index in range(1001)
    ]
    interviews = [
        {
            "id": str(UUID(int=index + 2000)),
            "employee_id": employee["id"],
            "status": "draft",
            "version": 1,
            "confirmed_no_ai_need": False,
            "created_at": "2026-12-01T10:00:00Z",
            "updated_at": "2026-12-01T10:00:00Z",
            "completed_at": None,
        }
        for index, employee in enumerate(employees)
    ]

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        assert method == "GET"
        assert access_token == "test-token"
        rows = employees if path == "/rest/v1/employees" else interviews
        offset = int((params or {}).get("offset", "0"))
        limit = int((params or {}).get("limit", "1000"))
        return rows[offset : offset + min(limit, 1000)]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    app.dependency_overrides[dependencies.get_admin_context] = lambda: {
        "user_id": str(UUID(int=9999)),
        "email": "admin@example.test",
        "access_token": "test-token",
    }
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/api/employees?limit=50&offset=1000")
    finally:
        app.dependency_overrides.pop(dependencies.get_admin_context, None)

    assert response.status_code == 200
    body = response.json()
    assert body["count"] == 1001
    assert len(body["items"]) == 1
    assert body["items"][0]["full_name"] == "کارمند فرضی 1001"


@pytest.mark.asyncio
async def test_employee_without_interview_can_start_a_new_one(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    employee_id = str(UUID(int=5001))
    interview_id = str(UUID(int=5002))
    calls: list[tuple[str, str]] = []

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        assert access_token == "test-token"
        calls.append((method, path))
        if method == "GET" and path == "/rest/v1/employees":
            return [{"id": employee_id}]
        if method == "POST" and path == "/rest/v1/interviews":
            assert json_body == {"employee_id": employee_id}
            return [
                {
                    "id": interview_id,
                    "employee_id": employee_id,
                    "status": "draft",
                    "version": 1,
                }
            ]
        raise AssertionError(f"Unexpected gateway request: {method} {path}")

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    app.dependency_overrides[dependencies.get_admin_context] = lambda: {
        "user_id": str(UUID(int=9999)),
        "email": "admin@example.test",
        "access_token": "test-token",
    }
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(f"/api/employees/{employee_id}/interview")
    finally:
        app.dependency_overrides.pop(dependencies.get_admin_context, None)

    assert response.status_code == 201
    assert response.json()["id"] == interview_id
    assert calls == [("GET", "/rest/v1/employees"), ("POST", "/rest/v1/interviews")]
