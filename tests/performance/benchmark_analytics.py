"""Synthetic, repeatable microbenchmark for the in-process dashboard analytics."""

from __future__ import annotations

import json
import math
import statistics
import sys
from pathlib import Path
from time import perf_counter
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from backend.app.api.reports_routes import build_excel  # noqa: E402
from backend.app.services.analytics import analyze_workspace  # noqa: E402


def identifier(value: int) -> str:
    return str(UUID(int=value))


def make_snapshot(employee_count: int = 5_000, services_per_employee: int = 2) -> dict:
    services = [
        {"id": identifier(10 + index), "name_fa": f"سرویس آزمایشی {index + 1}"}
        for index in range(5)
    ]
    plans = []
    for service_index, service in enumerate(services):
        for tier, plan_type in enumerate(("free", "paid")):
            plans.append(
                {
                    "id": identifier(100 + service_index * 2 + tier),
                    "service_id": service["id"],
                    "name_fa": "رایگان" if tier == 0 else "حرفه‌ای",
                    "plan_type": plan_type,
                    "comparison_group": "benchmark",
                    "tier_rank": tier,
                    "price_amount": 10 if tier else 0,
                    "currency": "USD",
                    "billing_period": "monthly",
                }
            )

    employees = []
    interviews = []
    answers = []
    for index in range(employee_count):
        employee_id = identifier(1_000 + index)
        interview_id = identifier(20_000 + index)
        completed = index % 2 == 0
        employees.append(
            {
                "id": employee_id,
                "full_name": f"کارمند فرضی {index + 1}",
                "department_id": identifier(30_000 + index % 20),
                "job_title_id": identifier(31_000 + index % 40),
            }
        )
        interviews.append(
            {
                "id": interview_id,
                "employee_id": employee_id,
                "status": "completed" if completed else "draft",
                "created_at": "2026-12-01T10:00:00Z",
                "updated_at": "2026-12-08T10:00:00Z",
                "completed_at": "2026-12-08T10:00:00Z" if completed else None,
            }
        )
        for service_offset in range(services_per_employee):
            service_index = (index + service_offset) % len(services)
            service = services[service_index]
            current_plan = plans[service_index * 2]
            requested_plan = plans[service_index * 2 + 1]
            answers.append(
                {
                    "id": identifier(40_000 + index * services_per_employee + service_offset),
                    "interview_id": interview_id,
                    "service_id": service["id"],
                    "usage_type": "work_only",
                    "future_need_status": "needed",
                    "current_plan_status": "selected_plan",
                    "current_plan_id": current_plan["id"],
                    "current_plan_payer": None,
                    "company_funding_request": None,
                    "requested_plan_status": "selected_plan",
                    "requested_plan_id": requested_plan["id"],
                }
            )

    departments = [
        {"id": identifier(30_000 + index), "name": f"واحد {index + 1}"}
        for index in range(20)
    ]
    job_titles = [
        {"id": identifier(31_000 + index), "name": f"عنوان {index + 1}"}
        for index in range(40)
    ]
    return {
        "employees": employees,
        "interviews": interviews,
        "interview_ai_services": answers,
        "interview_service_features": [],
        "interview_service_purposes": [],
        "services": services,
        "plans": plans,
        "features": [],
        "purposes": [],
        "departments": departments,
        "job_titles": job_titles,
    }


def make_export_snapshot(snapshot: dict) -> dict:
    return {
        "employees": snapshot["employees"],
        "interviews": snapshot["interviews"],
        "interview_ai_services": snapshot["interview_ai_services"],
        "interview_service_features": [],
        "interview_service_purposes": [],
        "ai_services": snapshot["services"],
        "ai_plans": snapshot["plans"],
        "ai_features": [],
        "usage_purposes": [],
        "departments": snapshot["departments"],
        "job_titles": snapshot["job_titles"],
        "app_settings": [],
    }


def main() -> None:
    employee_count = 5_000
    services_per_employee = 2
    snapshot = make_snapshot(employee_count, services_per_employee)

    # One warm-up followed by timed runs; timing is diagnostic, not a CI gate.
    expected_completed = (employee_count + 1) // 2
    warmup = analyze_workspace(snapshot)
    assert warmup["kpis"]["unique_employees"] == employee_count
    assert warmup["kpis"]["completed_interviews"] == expected_completed
    assert warmup["kpis"]["service_selections"] == expected_completed * services_per_employee

    durations = []
    for _ in range(7):
        started = perf_counter()
        report = analyze_workspace(snapshot)
        durations.append((perf_counter() - started) * 1_000)
        assert report["kpis"]["unique_employees"] == employee_count

    export_snapshot = make_export_snapshot(snapshot)
    excel_durations = []
    excel_bytes = 0
    for _ in range(3):
        started = perf_counter()
        workbook = build_excel(export_snapshot)
        excel_durations.append((perf_counter() - started) * 1_000)
        excel_bytes = len(workbook.getvalue())
        assert excel_bytes > 0

    ordered = sorted(durations)
    p95_index = min(len(ordered) - 1, math.ceil(len(ordered) * 0.95) - 1)
    ordered_excel = sorted(excel_durations)
    excel_p95_index = min(
        len(ordered_excel) - 1, math.ceil(len(ordered_excel) * 0.95) - 1
    )
    print(
        json.dumps(
            {
                "scope": (
                    "in-process analytics and Excel generation; excludes DB, HTTP, "
                    "and Vercel cold start"
                ),
                "employees": employee_count,
                "interviews": employee_count,
                "service_answers": employee_count * services_per_employee,
                "analytics_runs": len(durations),
                "analytics_median_ms": round(statistics.median(durations), 2),
                "analytics_p95_ms": round(ordered[p95_index], 2),
                "excel_runs": len(excel_durations),
                "excel_median_ms": round(statistics.median(excel_durations), 2),
                "excel_p95_ms": round(ordered_excel[excel_p95_index], 2),
                "excel_max_ms": round(max(excel_durations), 2),
                "xlsx_bytes": excel_bytes,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
