from __future__ import annotations

import gzip
import json
from copy import deepcopy
from uuid import uuid4

import pytest
from fastapi import HTTPException
from openpyxl import load_workbook
from starlette.requests import Request

from backend.app.api.reports_routes import (
    MAX_BACKUP_BYTES,
    MAX_REQUEST_BYTES,
    _read_backup_request,
    _validate_backup,
    build_excel,
)
from backend.app.services.snapshot import SNAPSHOT_TABLES


def empty_snapshot() -> dict[str, list[dict[str, object]]]:
    return {table: [] for table in SNAPSHOT_TABLES}


def make_request(body: bytes, headers: list[tuple[bytes, bytes]]) -> Request:
    sent = False

    async def receive() -> dict[str, object]:
        nonlocal sent
        if sent:
            return {"type": "http.disconnect"}
        sent = True
        return {"type": "http.request", "body": body, "more_body": False}

    return Request({"type": "http", "headers": headers, "method": "POST", "path": "/"}, receive)


def test_excel_has_eight_rtl_sheets_keeps_non_user_and_escapes_formula() -> None:
    snapshot = empty_snapshot()
    employee_id = str(uuid4())
    snapshot["employees"] = [{"id": employee_id, "full_name": '=HYPERLINK("https://example.test")'}]
    workbook = load_workbook(build_excel(snapshot), data_only=False)

    assert workbook.sheetnames == [
        "Employees",
        "AI Services",
        "Features",
        "Usage",
        "Subscriptions",
        "Statistics",
        "Purchase Requirements",
        "Complete Data",
    ]
    assert all(sheet.sheet_view.rightToLeft for sheet in workbook.worksheets)
    assert workbook["Employees"]["A2"].value == employee_id
    name_cell = workbook["Employees"]["B2"]
    assert name_cell.value.startswith("'=")
    assert name_cell.data_type == "s"
    assert any(
        workbook["Statistics"].cell(row, 1).value == "زمان تهیه خروجی"
        for row in range(2, workbook["Statistics"].max_row + 1)
    )


def test_excel_includes_global_application_settings_when_available() -> None:
    snapshot = empty_snapshot()
    snapshot["app_settings"] = [
        {
            "key": "application",
            "value": {"application_name": "سامانه فرضی", "organization_name": "سازمان نمونه"},
        }
    ]
    workbook = load_workbook(build_excel(snapshot))
    values = {
        workbook["Statistics"].cell(row, 1).value: workbook["Statistics"].cell(row, 2).value
        for row in range(2, workbook["Statistics"].max_row + 1)
    }
    assert values["نام برنامه"] == "سامانه فرضی"
    assert values["نام سازمان"] == "سازمان نمونه"


def test_backup_validator_accepts_complete_empty_snapshot_and_checksum_is_stable() -> None:
    backup = {
        "product": "ai-needs-survey",
        "schema_version": 1,
        "generated_at": "2026-12-07T10:00:00Z",
        "tables": empty_snapshot(),
    }

    _, first_checksum = _validate_backup(backup)
    _, second_checksum = _validate_backup(deepcopy(backup))

    assert len(first_checksum) == 64
    assert first_checksum == second_checksum


def test_excel_separates_personal_funding_from_subscription_purchase_decision() -> None:
    snapshot = empty_snapshot()
    employee_id, interview_id, service_id, plan_id, answer_id = [str(uuid4()) for _ in range(5)]
    snapshot["employees"] = [{"id": employee_id, "full_name": "کارمند فرضی"}]
    snapshot["interviews"] = [
        {"id": interview_id, "employee_id": employee_id, "status": "completed"}
    ]
    snapshot["ai_services"] = [
        {"id": service_id, "name_fa": "سرویس آزمایشی", "features_applicable": False}
    ]
    snapshot["ai_plans"] = [
        {
            "id": plan_id,
            "service_id": service_id,
            "name_fa": "اشتراک پولی",
            "plan_type": "paid",
            "price_amount": None,
        }
    ]
    snapshot["interview_ai_services"] = [
        {
            "id": answer_id,
            "interview_id": interview_id,
            "service_id": service_id,
            "usage_type": "work_only",
            "future_need_status": "needed",
            "current_plan_id": plan_id,
            "current_plan_status": "selected_plan",
            "current_plan_payer": "employee",
            "company_funding_request": "requested",
            "requested_plan_id": plan_id,
            "requested_plan_status": "selected_plan",
        }
    ]

    workbook = load_workbook(build_excel(snapshot))

    values = [cell.value for cell in workbook["Subscriptions"][2]]
    assert values[6] == "حفظ اشتراک فعلی"
    assert values[7] == "خود کارمند"
    assert values[8] == "درخواست شده"
    statistics = [
        workbook["Statistics"].cell(row, 1).value
        for row in range(2, workbook["Statistics"].max_row + 1)
    ]
    assert "تأمین هزینه اشتراک شخصی" in statistics


def test_employee_sheet_counts_each_answered_service_once() -> None:
    snapshot = empty_snapshot()
    employee_id, interview_id = str(uuid4()), str(uuid4())
    service_ids = [str(uuid4()), str(uuid4())]
    snapshot["employees"] = [{"id": employee_id, "full_name": "کارمند فرضی"}]
    snapshot["interviews"] = [
        {"id": interview_id, "employee_id": employee_id, "status": "completed"}
    ]
    snapshot["ai_services"] = [
        {"id": service_id, "name_fa": f"سرویس {index + 1}"}
        for index, service_id in enumerate(service_ids)
    ]
    snapshot["interview_ai_services"] = [
        {
            "id": str(uuid4()),
            "interview_id": interview_id,
            "service_id": service_id,
            "usage_type": "work_only",
            "future_need_status": "not_needed",
        }
        for service_id in service_ids
    ]

    workbook = load_workbook(build_excel(snapshot))

    assert workbook["Employees"]["F2"].value == 2


def test_backup_validator_rejects_cross_service_plan_and_duplicate_employee_interview() -> None:
    category_id, service_a, service_b, plan_b = [str(uuid4()) for _ in range(4)]
    employee_id, interview_id, answer_id = [str(uuid4()) for _ in range(3)]
    snapshot = empty_snapshot()
    snapshot["ai_categories"] = [{"id": category_id}]
    snapshot["ai_services"] = [
        {"id": service_a, "category_id": category_id},
        {"id": service_b, "category_id": category_id},
    ]
    snapshot["ai_plans"] = [{"id": plan_b, "service_id": service_b}]
    snapshot["employees"] = [{"id": employee_id}]
    snapshot["interviews"] = [{"id": interview_id, "employee_id": employee_id}]
    snapshot["interview_ai_services"] = [
        {
            "id": answer_id,
            "interview_id": interview_id,
            "service_id": service_a,
            "current_plan_id": plan_b,
        }
    ]
    backup = {"schema_version": 1, "tables": snapshot}

    with pytest.raises(HTTPException) as error:
        _validate_backup(backup)
    assert error.value.status_code == 422

    snapshot["interview_ai_services"][0]["current_plan_id"] = None
    snapshot["interviews"].append({"id": str(uuid4()), "employee_id": employee_id})
    with pytest.raises(HTTPException, match="فقط یک مصاحبه"):
        _validate_backup(backup)


@pytest.mark.asyncio
async def test_backup_request_accepts_gzip_and_limits_decompressed_size() -> None:
    raw = json.dumps({"tables": empty_snapshot()}).encode()
    compressed = gzip.compress(raw)
    request = make_request(
        compressed,
        [
            (b"content-encoding", b"gzip"),
            (b"content-length", str(len(compressed)).encode()),
        ],
    )
    assert (await _read_backup_request(request))["tables"] == empty_snapshot()

    compressed_bomb = gzip.compress(b" " * (MAX_BACKUP_BYTES + 1))
    bomb_request = make_request(compressed_bomb, [(b"content-encoding", b"gzip")])
    with pytest.raises(HTTPException) as error:
        await _read_backup_request(bomb_request)
    assert error.value.status_code == 413


@pytest.mark.asyncio
async def test_backup_request_rejects_large_uncompressed_requests() -> None:
    request = make_request(b" " * (MAX_REQUEST_BYTES + 1), [])
    with pytest.raises(HTTPException) as error:
        await _read_backup_request(request)
    assert error.value.status_code == 413


def test_legacy_purposes_export_as_one_list_without_time_labels() -> None:
    snapshot = empty_snapshot()
    snapshot["employees"] = [{"id": "employee", "full_name": "کارمند فرضی"}]
    snapshot["interviews"] = [{"id": "interview", "employee_id": "employee", "status": "completed"}]
    snapshot["ai_services"] = [{"id": "service", "name_fa": "ابزار"}]
    snapshot["interview_ai_services"] = [
        {"id": "answer", "interview_id": "interview", "service_id": "service"}
    ]
    snapshot["usage_purposes"] = [{"id": "purpose", "name_fa": "ترجمه"}]
    snapshot["interview_service_purposes"] = [
        {"interview_service_id": "answer", "purpose_id": "purpose", "intent": intent}
        for intent in ("used", "needed")
    ]
    workbook = load_workbook(build_excel(snapshot))
    assert workbook["Usage"].max_column == 4
    assert workbook["Usage"].max_row == 2
    assert workbook["Usage"]["D2"].value == "ترجمه"
    assert workbook["Complete Data"]["J2"].value == "ترجمه"
