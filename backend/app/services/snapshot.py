from __future__ import annotations

import asyncio
from datetime import date
from typing import Any

from backend.app.services.supabase_gateway import SupabaseGateway

SNAPSHOT_TABLES = (
    "departments",
    "job_titles",
    "ai_categories",
    "ai_services",
    "ai_features",
    "ai_plans",
    "usage_purposes",
    "employees",
    "interviews",
    "interview_ai_services",
    "interview_service_features",
    "interview_service_purposes",
    "app_settings",
)


async def _all_rows(
    gateway: SupabaseGateway, table: str, access_token: str
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    page_size = 1000
    offset = 0
    order = {
        "interview_service_features": "interview_service_id.asc,feature_id.asc,intent.asc",
        "interview_service_purposes": "interview_service_id.asc,purpose_id.asc,intent.asc",
        "app_settings": "key.asc",
    }.get(table, "id.asc")
    while True:
        page = await gateway.request(
            "GET",
            f"/rest/v1/{table}",
            access_token,
            params={"select": "*", "order": order, "limit": str(page_size), "offset": str(offset)},
        )
        rows.extend(page)
        if len(page) < page_size:
            return rows
        offset += page_size


async def load_snapshot(
    gateway: SupabaseGateway, access_token: str
) -> dict[str, list[dict[str, Any]]]:
    pages = await asyncio.gather(
        *(_all_rows(gateway, table, access_token) for table in SNAPSHOT_TABLES)
    )
    return dict(zip(SNAPSHOT_TABLES, pages, strict=True))


def filter_snapshot(
    snapshot: dict[str, list[dict[str, Any]]], filters: dict[str, Any]
) -> dict[str, list[dict[str, Any]]]:
    interviews = {str(row["employee_id"]): row for row in snapshot.get("interviews", [])}
    answers_by_interview: dict[str, list[dict[str, Any]]] = {}
    for answer in snapshot.get("interview_ai_services", []):
        answers_by_interview.setdefault(str(answer["interview_id"]), []).append(answer)
    selected_employees: set[str] = set()
    selected_interviews: set[str] = set()
    selected_answers: set[str] = set()
    q = str(filters.get("q") or "").casefold().strip()
    date_from = date.fromisoformat(str(filters["date_from"])) if filters.get("date_from") else None
    date_to = date.fromisoformat(str(filters["date_to"])) if filters.get("date_to") else None
    answer_filter_keys = ("service_id", "usage_type", "current_plan_id", "requested_plan_id")
    for employee in snapshot.get("employees", []):
        employee_id = str(employee["id"])
        interview = interviews.get(employee_id)
        if filters.get("employee_id") and employee_id != str(filters["employee_id"]):
            continue
        if filters.get("department_id") and str(employee.get("department_id")) != str(
            filters["department_id"]
        ):
            continue
        if filters.get("job_title_id") and str(employee.get("job_title_id")) != str(
            filters["job_title_id"]
        ):
            continue
        if q and q not in str(employee.get("full_name", "")).casefold():
            continue
        if filters.get("status") and (
            not interview or interview.get("status") != filters["status"]
        ):
            continue
        if date_from or date_to:
            interview_date = (interview or {}).get("updated_at") or employee.get("updated_at")
            parsed = date.fromisoformat(str(interview_date)[:10]) if interview_date else None
            if date_from and (not parsed or parsed < date_from):
                continue
            if date_to and (not parsed or parsed > date_to):
                continue
        answers = answers_by_interview.get(str((interview or {}).get("id")), [])
        matching = [
            answer
            for answer in answers
            if all(
                not filters.get(key) or str(answer.get(key)) == str(filters[key])
                for key in answer_filter_keys
            )
        ]
        if any(filters.get(key) for key in answer_filter_keys) and not matching:
            continue
        selected_employees.add(employee_id)
        if interview:
            selected_interviews.add(str(interview["id"]))
        selected_answers.update(str(answer["id"]) for answer in matching)

    return {
        **snapshot,
        "employees": [
            row for row in snapshot.get("employees", []) if str(row["id"]) in selected_employees
        ],
        "interviews": [
            row for row in snapshot.get("interviews", []) if str(row["id"]) in selected_interviews
        ],
        "interview_ai_services": [
            row
            for row in snapshot.get("interview_ai_services", [])
            if str(row["id"]) in selected_answers
        ],
        "interview_service_features": [
            row
            for row in snapshot.get("interview_service_features", [])
            if any(
                str(answer["id"]) == str(row["interview_service_id"])
                for answer in snapshot.get("interview_ai_services", [])
                if str(answer["id"]) in selected_answers
            )
        ],
        "interview_service_purposes": [
            row
            for row in snapshot.get("interview_service_purposes", [])
            if any(
                str(answer["id"]) == str(row["interview_service_id"])
                for answer in snapshot.get("interview_ai_services", [])
                if str(answer["id"]) in selected_answers
            )
        ],
    }
