from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID

import httpx
import pytest

from backend.app.api import dependencies, domain_routes
from backend.app.core.errors import SupabaseRequestError
from backend.app.main import app

ADMIN_CONTEXT = {
    "user_id": str(UUID(int=9999)),
    "email": "admin@example.test",
    "access_token": "test-token",
}
EMPLOYEE_ID = str(UUID(int=7001))
INTERVIEW_ID = str(UUID(int=7002))
SERVICE_ID = str(UUID(int=7003))
PLAN_ID = str(UUID(int=7004))


@contextmanager
def admin_context() -> Iterator[None]:
    app.dependency_overrides[dependencies.get_admin_context] = lambda: ADMIN_CONTEXT
    try:
        yield
    finally:
        app.dependency_overrides.pop(dependencies.get_admin_context, None)


@pytest.mark.asyncio
async def test_create_employee_uses_atomic_rpc_and_normalizes_name(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, dict[str, object]]] = []

    async def fake_rpc(
        function: str, access_token: str, payload: dict[str, object]
    ) -> dict[str, object]:
        calls.append((function, access_token, payload))
        return {"id": EMPLOYEE_ID, "interview": {"version": 1}}

    monkeypatch.setattr(domain_routes.gateway, "rpc", fake_rpc)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.post(
                "/api/employees",
                json={"full_name": "  کارمند   فرضی  ", "department_id": None},
            )

    assert response.status_code == 201
    assert response.json() == {"id": EMPLOYEE_ID, "interview": {"version": 1}}
    assert calls == [
        (
            "create_employee_with_interview",
            "test-token",
            {"p_full_name": "کارمند فرضی", "p_department_id": None, "p_job_title_id": None},
        )
    ]


@pytest.mark.asyncio
async def test_save_interview_sends_payer_and_future_need_to_atomic_rpc(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, dict[str, object]]] = []

    async def fake_rpc(
        function: str, access_token: str, payload: dict[str, object]
    ) -> dict[str, object]:
        calls.append((function, access_token, payload))
        return {"version": 2, "status": "completed"}

    monkeypatch.setattr(domain_routes.gateway, "rpc", fake_rpc)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.put(
                f"/api/employees/{EMPLOYEE_ID}/interview",
                json={
                    "expected_version": 1,
                    "employee": {"full_name": "کارمند فرضی"},
                    "confirmed_no_ai_need": False,
                    "status": "completed",
                    "services": [
                        {
                            "service_id": SERVICE_ID,
                            "usage_type": "mostly_personal",
                            "future_need_status": "needed",
                            "current_plan_status": "selected_plan",
                            "current_plan_id": PLAN_ID,
                            "current_plan_payer": "employee",
                            "company_funding_request": "requested",
                            "requested_plan_status": "selected_plan",
                            "requested_plan_id": PLAN_ID,
                        }
                    ],
                },
            )

    assert response.status_code == 200
    assert response.json() == {"version": 2, "status": "completed"}
    assert calls[0][0:2] == ("save_interview", "test-token")
    rpc_payload = calls[0][2]
    assert rpc_payload["p_employee_id"] == EMPLOYEE_ID
    assert rpc_payload["p_status"] == "completed"
    answer = rpc_payload["p_services"][0]
    assert answer["future_need_status"] == "needed"
    assert answer["current_plan_payer"] == "employee"
    assert answer["company_funding_request"] == "requested"


@pytest.mark.asyncio
async def test_stale_interview_version_is_returned_as_conflict(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def fake_rpc(
        function: str, access_token: str, payload: dict[str, object]
    ) -> dict[str, object]:
        raise SupabaseRequestError(409, "stale version", "40001")

    monkeypatch.setattr(domain_routes.gateway, "rpc", fake_rpc)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.put(
                f"/api/employees/{EMPLOYEE_ID}/interview",
                json={
                    "expected_version": 1,
                    "employee": {"full_name": "کارمند فرضی"},
                    "status": "draft",
                },
            )

    assert response.status_code == 409
    assert "دستگاه دیگری" in response.json()["detail"]


@pytest.mark.asyncio
async def test_deletes_require_explicit_confirmation_and_target_correct_rows(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str, str, str]] = []

    async def fake_request(
        method: str,
        path: str,
        access_token: str,
        *,
        params: dict[str, str] | None = None,
        json_body: object = None,
        prefer: str = "return=representation",
    ) -> list[dict[str, object]]:
        calls.append((method, path, access_token))
        return [{"id": EMPLOYEE_ID if "employees" in path else INTERVIEW_ID}]

    monkeypatch.setattr(domain_routes.gateway, "request", fake_request)
    with admin_context():
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        ) as client:
            interview_without_confirmation = await client.delete(
                f"/api/employees/{EMPLOYEE_ID}/interview"
            )
            employee_without_confirmation = await client.delete(f"/api/employees/{EMPLOYEE_ID}")
            deleted_interview = await client.delete(
                f"/api/employees/{EMPLOYEE_ID}/interview?confirm=true"
            )
            deleted_employee = await client.delete(f"/api/employees/{EMPLOYEE_ID}?confirm=true")

    assert interview_without_confirmation.status_code == 428
    assert employee_without_confirmation.status_code == 428
    assert deleted_interview.status_code == 200
    assert deleted_employee.status_code == 200
    assert deleted_interview.json() == {"deleted": True}
    assert deleted_employee.json() == {"deleted": True}
    assert calls == [
        ("DELETE", f"/rest/v1/interviews?employee_id=eq.{EMPLOYEE_ID}", "test-token"),
        ("DELETE", f"/rest/v1/employees?id=eq.{EMPLOYEE_ID}", "test-token"),
    ]


def test_service_purposes_accept_legacy_intents_and_save_as_one_list() -> None:
    from backend.app.api.schemas import ServiceAnswer

    purpose_id = str(UUID(int=8001))
    answer = ServiceAnswer.model_validate(
        {
            "service_id": SERVICE_ID,
            "purposes": [
                {"purpose_id": purpose_id, "intent": intent} for intent in ("used", "needed")
            ],
        }
    )
    assert len(answer.purposes) == 1
    assert answer.purposes[0].intent == "used"
    assert str(answer.purposes[0].purpose_id) == purpose_id
