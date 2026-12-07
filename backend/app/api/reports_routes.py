from __future__ import annotations

import hashlib
import json
import zlib
from datetime import UTC, date, datetime
from io import BytesIO
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

from backend.app.api.dependencies import gateway, get_admin_context
from backend.app.core.errors import SupabaseNotConfigured, SupabaseRequestError
from backend.app.services.analytics import analyze_workspace
from backend.app.services.snapshot import SNAPSHOT_TABLES, filter_snapshot, load_snapshot

router = APIRouter(prefix="/api")
SCHEMA_VERSION = 1
MAX_BACKUP_BYTES = 20 * 1024 * 1024
MAX_REQUEST_BYTES = 4 * 1024 * 1024
HEADER_FILL = PatternFill("solid", fgColor="5146D8")
HEADER_FONT = Font(color="FFFFFF", bold=True, name="Vazirmatn")
THIN_BORDER = Border(bottom=Side(style="thin", color="DDE2EF"))


def _api_error(error: SupabaseNotConfigured | SupabaseRequestError) -> None:
    if isinstance(error, SupabaseNotConfigured):
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    if error.status_code in {401, 403}:
        raise HTTPException(status_code=error.status_code, detail="نشست مدیر معتبر نیست") from error
    raise HTTPException(
        status_code=502, detail="دریافت اطلاعات از پایگاه داده انجام نشد"
    ) from error


async def _filtered_snapshot(
    context: dict[str, str], filters: dict[str, Any]
) -> dict[str, list[dict[str, Any]]]:
    try:
        snapshot = await load_snapshot(gateway, context["access_token"])
    except (SupabaseNotConfigured, SupabaseRequestError) as error:
        _api_error(error)
    return filter_snapshot(
        snapshot, {key: value for key, value in filters.items() if value is not None}
    )


def _text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _write_text(cell: Any, value: Any) -> None:
    text = _text(value)
    if text and text.lstrip(" \t\r\n")[:1] in {"=", "+", "-", "@"}:
        text = "'" + text
    cell.value = text
    cell.data_type = "s"
    cell.alignment = Alignment(horizontal="right", vertical="top", wrap_text=True)


async def _read_backup_request(request: Request) -> dict[str, Any]:
    raw_length = request.headers.get("content-length")
    if raw_length and raw_length.isdigit() and int(raw_length) > MAX_REQUEST_BYTES:
        raise HTTPException(status_code=413, detail="حجم درخواست فشرده از حد مجاز بیشتر است.")
    raw = await request.body()
    if len(raw) > MAX_REQUEST_BYTES:
        raise HTTPException(status_code=413, detail="حجم درخواست فشرده از حد مجاز بیشتر است.")
    encoding = request.headers.get("content-encoding", "identity").lower()
    if encoding == "gzip":
        try:
            decoder = zlib.decompressobj(16 + zlib.MAX_WBITS)
            payload = decoder.decompress(raw, MAX_BACKUP_BYTES + 1)
            if len(payload) > MAX_BACKUP_BYTES or decoder.unconsumed_tail:
                raise HTTPException(
                    status_code=413, detail="حجم فایل پشتیبان از ۲۰ مگابایت بیشتر است."
                )
            if decoder.unused_data or not decoder.eof:
                raise HTTPException(
                    status_code=422, detail="فایل فشرده پشتیبان کامل یا معتبر نیست."
                )
            payload += decoder.flush()
        except zlib.error as error:
            raise HTTPException(status_code=422, detail="فایل فشرده پشتیبان معتبر نیست.") from error
    elif encoding in {"", "identity"}:
        payload = raw
    else:
        raise HTTPException(status_code=415, detail="نوع فشرده‌سازی فایل پشتیبان پشتیبانی نمی‌شود.")
    if len(payload) > MAX_BACKUP_BYTES:
        raise HTTPException(status_code=413, detail="حجم فایل پشتیبان از ۲۰ مگابایت بیشتر است.")
    try:
        body = json.loads(payload)
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise HTTPException(
            status_code=422, detail="محتوای فایل پشتیبان JSON معتبر نیست."
        ) from error
    if not isinstance(body, dict):
        raise HTTPException(status_code=422, detail="قالب درخواست پشتیبان معتبر نیست.")
    return body


def _row(sheet: Any, values: list[Any]) -> None:
    cells = sheet.max_row + 1
    sheet.append([None] * len(values))
    for column, value in enumerate(values, start=1):
        cell = sheet.cell(row=cells, column=column)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            cell.value = value
            cell.alignment = Alignment(horizontal="right", vertical="top")
        else:
            _write_text(cell, value)


def _prepared_snapshot(
    snapshot: dict[str, list[dict[str, Any]]],
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    employees = {str(row["id"]): row for row in snapshot.get("employees", [])}
    interviews = {str(row["employee_id"]): row for row in snapshot.get("interviews", [])}
    departments = {str(row["id"]): row for row in snapshot.get("departments", [])}
    job_titles = {str(row["id"]): row for row in snapshot.get("job_titles", [])}
    services = {str(row["id"]): row for row in snapshot.get("ai_services", [])}
    plans = {str(row["id"]): row for row in snapshot.get("ai_plans", [])}
    features = {str(row["id"]): row for row in snapshot.get("ai_features", [])}
    purposes = {str(row["id"]): row for row in snapshot.get("usage_purposes", [])}
    feature_rows: dict[str, list[dict[str, Any]]] = {}
    for row in snapshot.get("interview_service_features", []):
        feature_rows.setdefault(str(row["interview_service_id"]), []).append(row)
    purpose_rows: dict[str, list[dict[str, Any]]] = {}
    for row in snapshot.get("interview_service_purposes", []):
        purpose_rows.setdefault(str(row["interview_service_id"]), []).append(row)
    answer_rows: dict[str, list[dict[str, Any]]] = {}
    for row in snapshot.get("interview_ai_services", []):
        answer_rows.setdefault(str(row["interview_id"]), []).append(row)
    complete: list[dict[str, Any]] = []
    for employee_id, employee in employees.items():
        interview = interviews.get(employee_id)
        answers = answer_rows.get(str((interview or {}).get("id")), [])
        if not answers:
            complete.append(
                {
                    "employee": employee,
                    "interview": interview,
                    "answer": None,
                    "department": departments.get(str(employee.get("department_id")), {}),
                    "job_title": job_titles.get(str(employee.get("job_title_id")), {}),
                }
            )
        for answer in answers:
            answer_id = str(answer["id"])
            service_id = str(answer.get("service_id"))
            current = plans.get(str(answer.get("current_plan_id")), {})
            target = plans.get(str(answer.get("requested_plan_id")), {})
            current_features = [
                {**row, "feature": features.get(str(row.get("feature_id")), {})}
                for row in feature_rows.get(answer_id, [])
            ]
            current_purposes = [
                {**row, "purpose": purposes.get(str(row.get("purpose_id")), {})}
                for row in purpose_rows.get(answer_id, [])
            ]
            complete.append(
                {
                    "employee": employee,
                    "interview": interview,
                    "answer": {
                        **answer,
                        "service": services.get(service_id, {}),
                        "current_plan": current,
                        "requested_plan": target,
                        "features": current_features,
                        "purposes": current_purposes,
                    },
                    "department": departments.get(str(employee.get("department_id")), {}),
                    "job_title": job_titles.get(str(employee.get("job_title_id")), {}),
                }
            )
    return complete, {
        "departments": departments,
        "job_titles": job_titles,
        "services": services,
        "plans": plans,
        "features": features,
        "purposes": purposes,
    }


def _decision(answer: dict[str, Any] | None, plans: dict[str, Any]) -> str:
    if not answer:
        return "بدون سرویس انتخاب‌شده"
    if answer.get("future_need_status") == "not_needed":
        return "بدون نیاز خرید"
    if answer.get("requested_plan_status") == "free_sufficient":
        return "کفایت نسخه رایگان"
    if answer.get("requested_plan_status") != "selected_plan":
        return "نامشخص"
    current = plans.get(str(answer.get("current_plan_id")), {})
    target = plans.get(str(answer.get("requested_plan_id")), {})
    if target.get("plan_type") == "free":
        return "کفایت نسخه رایگان"
    if answer.get("current_plan_id") == answer.get("requested_plan_id"):
        return "حفظ اشتراک فعلی"
    if current.get("plan_type") in {"paid", "organization", "education"}:
        if (
            current.get("comparison_group") == target.get("comparison_group")
            and current.get("tier_rank") is not None
            and target.get("tier_rank") is not None
        ):
            return "ارتقا" if target["tier_rank"] > current["tier_rank"] else "حفظ اشتراک فعلی"
    return "خرید جدید"


def build_excel(snapshot: dict[str, list[dict[str, Any]]]) -> BytesIO:
    report = analyze_workspace(
        {
            **snapshot,
            "services": snapshot.get("ai_services", []),
            "plans": snapshot.get("ai_plans", []),
            "features": snapshot.get("ai_features", []),
            "purposes": snapshot.get("usage_purposes", []),
        }
    )
    rows, _ = _prepared_snapshot(snapshot)
    wb = Workbook()
    wb.remove(wb.active)
    sheet_headers = {
        "Employees": [
            "شناسه کارمند",
            "نام و نام خانوادگی",
            "واحد سازمانی",
            "عنوان شغلی",
            "وضعیت مصاحبه",
            "تعداد سرویس‌ها",
            "تاریخ ثبت",
            "آخرین ویرایش",
        ],
        "AI Services": [
            "شناسه کارمند",
            "نام کارمند",
            "واحد سازمانی",
            "سرویس",
            "وضعیت استفاده",
            "نوع استفاده",
        ],
        "Features": ["شناسه کارمند", "نام کارمند", "سرویس", "قابلیت", "نوع پاسخ"],
        "Usage": ["شناسه کارمند", "نام کارمند", "سرویس", "کاربرد", "نوع پاسخ"],
        "Subscriptions": [
            "شناسه کارمند",
            "نام کارمند",
            "واحد سازمانی",
            "سرویس",
            "اشتراک فعلی",
            "اشتراک موردنیاز",
            "وضعیت تصمیم",
            "پرداخت‌کننده فعلی",
            "درخواست تقبل هزینه توسط شرکت",
        ],
        "Statistics": ["شاخص", "مقدار", "مبنای محاسبه"],
        "Purchase Requirements": [
            "سرویس",
            "اشتراک",
            "تعداد متقاضیان",
            "قیمت واحد",
            "ارز",
            "هزینه تخمینی ماهانه",
            "هزینه تخمینی سالانه",
            "خرید جدید",
            "ارتقا",
        ],
        "Complete Data": [
            "شناسه کارمند",
            "نام کارمند",
            "واحد",
            "عنوان شغلی",
            "وضعیت مصاحبه",
            "سرویس",
            "نوع استفاده",
            "نیاز آینده",
            "قابلیت‌ها",
            "کاربردها",
            "اشتراک فعلی",
            "پرداخت‌کننده",
            "درخواست تقبل هزینه",
            "اشتراک موردنیاز",
            "وضعیت خرید/ارتقا",
        ],
    }
    for title, headers in sheet_headers.items():
        sheet = wb.create_sheet(title)
        sheet.sheet_view.rightToLeft = True
        sheet.freeze_panes = "A2"
        sheet.append(headers)
        sheet.auto_filter.ref = f"A1:{sheet.cell(row=1, column=len(headers)).column_letter}1"
        for cell in sheet[1]:
            cell.fill = HEADER_FILL
            cell.font = HEADER_FONT
            cell.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
            cell.border = THIN_BORDER
        sheet.row_dimensions[1].height = 30

    employees_sheet = wb["Employees"]
    distinct: dict[str, dict[str, Any]] = {}
    for row in rows:
        employee = row["employee"]
        distinct[str(employee["id"])] = row
    for employee_id, row in distinct.items():
        employee, interview = row["employee"], row["interview"] or {}
        employee_services = [
            item for item in rows if str(item["employee"]["id"]) == employee_id and item["answer"]
        ]
        _row(
            employees_sheet,
            [
                employee_id,
                employee.get("full_name"),
                row["department"].get("name"),
                row["job_title"].get("name"),
                interview.get("status", "بدون مصاحبه"),
                len(employee_services),
                employee.get("created_at"),
                employee.get("updated_at"),
            ],
        )

    usage_names = {
        "work_only": "کاملاً کاری",
        "mostly_work": "بیشتر کاری",
        "equal_work_personal": "کاری و شخصی به یک اندازه",
        "mostly_personal": "بیشتر شخصی",
        "personal_only": "کاملاً شخصی",
        "not_using": "هنوز استفاده نمی‌کند",
    }
    intent_names = {"used": "استفاده فعلی", "needed": "نیاز آینده"}
    payer_names = {
        "employee": "خود کارمند",
        "company": "شرکت",
        "other_org": "شخص یا سازمان دیگر",
        "unknown": "نامشخص",
    }
    funding_names = {
        "requested": "درخواست شده",
        "not_requested": "درخواست نشده",
        "unknown": "نامشخص",
    }
    need_names = {"needed": "نیاز دارد", "not_needed": "نیاز ندارد", "unknown": "نامشخص"}
    for row in rows:
        answer, employee, interview = row["answer"], row["employee"], row["interview"] or {}
        if not answer:
            _row(
                wb["Complete Data"],
                [
                    employee["id"],
                    employee.get("full_name"),
                    row["department"].get("name"),
                    row["job_title"].get("name"),
                    interview.get("status", "بدون مصاحبه"),
                    "عدم استفاده/نیاز ثبت‌نشده",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "",
                ],
            )
            continue
        service_name = answer["service"].get("name_fa") or answer["service"].get("name_en")
        if interview.get("status") == "completed":
            _row(
                wb["AI Services"],
                [
                    employee["id"],
                    employee.get("full_name"),
                    row["department"].get("name"),
                    service_name,
                    "عدم استفاده فعلی"
                    if answer.get("usage_type") == "not_using"
                    else "استفاده فعلی",
                    usage_names.get(answer.get("usage_type"), "نامشخص"),
                ],
            )
            _row(
                wb["Subscriptions"],
                [
                    employee["id"],
                    employee.get("full_name"),
                    row["department"].get("name"),
                    service_name,
                    answer["current_plan"].get("name_fa") or answer.get("current_plan_other"),
                    answer["requested_plan"].get("name_fa") or answer.get("requested_plan_other"),
                    _decision(
                        answer,
                        {
                            key: value
                            for key, value in (
                                (str(p["id"]), p) for p in snapshot.get("ai_plans", [])
                            )
                        },
                    ),
                    payer_names.get(answer.get("current_plan_payer"), ""),
                    funding_names.get(answer.get("company_funding_request"), ""),
                ],
            )
        for feature in answer["features"]:
            _row(
                wb["Features"],
                [
                    employee["id"],
                    employee.get("full_name"),
                    service_name,
                    feature["feature"].get("name_fa") or feature["feature"].get("name_en"),
                    intent_names.get(feature.get("intent"), "نامشخص"),
                ],
            )
        for purpose in answer["purposes"]:
            _row(
                wb["Usage"],
                [
                    employee["id"],
                    employee.get("full_name"),
                    service_name,
                    purpose["purpose"].get("name_fa") or purpose["purpose"].get("name_en"),
                    intent_names.get(purpose.get("intent"), "نامشخص"),
                ],
            )
        current_features = "، ".join(
            (item["feature"].get("name_fa") or item["feature"].get("name_en") or "")
            + (" (نیاز آینده)" if item.get("intent") == "needed" else "")
            for item in answer["features"]
        )
        purposes_text = "، ".join(
            (item["purpose"].get("name_fa") or item["purpose"].get("name_en") or "")
            + (" (نیاز آینده)" if item.get("intent") == "needed" else "")
            for item in answer["purposes"]
        )
        _row(
            wb["Complete Data"],
            [
                employee["id"],
                employee.get("full_name"),
                row["department"].get("name"),
                row["job_title"].get("name"),
                interview.get("status"),
                service_name,
                usage_names.get(answer.get("usage_type"), "نامشخص"),
                need_names.get(answer.get("future_need_status"), ""),
                current_features,
                purposes_text,
                answer["current_plan"].get("name_fa") or answer.get("current_plan_other"),
                payer_names.get(answer.get("current_plan_payer"), ""),
                funding_names.get(answer.get("company_funding_request"), ""),
                answer["requested_plan"].get("name_fa") or answer.get("requested_plan_other"),
                _decision(
                    answer,
                    {
                        key: value
                        for key, value in ((str(p["id"]), p) for p in snapshot.get("ai_plans", []))
                    },
                ),
            ],
        )

    report_rows = report["purchase_requirements"]
    for item in report_rows:
        _row(
            wb["Purchase Requirements"],
            [
                item["service"],
                item["plan"],
                item["applicants"],
                item["price_amount"],
                item["currency"],
                item["estimated_monthly"],
                item["estimated_annual"],
                item["new_purchase_requests"],
                item["upgrade_requests"],
            ],
        )
    kpis = report["kpis"]
    denominator = kpis["paid_applicant_percent_denominator"]
    stats = [
        ("تعداد کارکنان یکتا", kpis["unique_employees"], "کارکنان در خروجی فیلترشده"),
        ("مصاحبه تکمیل‌شده", kpis["completed_interviews"], "فقط status=completed"),
        ("مصاحبه ناقص", kpis["incomplete_interviews"], "برای تصمیم خرید محاسبه نشده"),
        (
            "واحدهای سازمانی بررسی‌شده",
            kpis["departments_surveyed"],
            "واحد یکتای دارای مصاحبه تکمیل‌شده",
        ),
        (
            "کارکنان دارای استفاده فعلی",
            kpis["current_users"],
            "افراد یکتا با نوع استفاده غیر از not_using",
        ),
        (
            "کارکنان بدون استفاده فعلی",
            kpis["non_user_employees"],
            "مصاحبه تکمیل‌شده و فاقد استفاده فعلی",
        ),
        (
            "سرویس‌های انتخاب‌شده",
            kpis["service_selections"],
            "تعداد پاسخ کارمند-سرویس در مصاحبه تکمیل‌شده",
        ),
        ("سرویس‌های مورد استفاده", kpis["services_in_use"], "سرویس یکتا با حداقل یک کاربر فعلی"),
        ("نیازهای آینده", kpis["future_need_services"], "تعداد پاسخ کارمند-سرویس با نیاز آینده"),
        (
            "کارکنان دارای حداقل یک نیاز آینده",
            kpis["future_need_employees"],
            "افراد یکتا در مصاحبه‌های تکمیل‌شده",
        ),
        (
            "متقاضیان اشتراک پولی",
            kpis["paid_applicants"],
            "افراد یکتا؛ شامل درخواست تأمین هزینه شخصی",
        ),
        (
            "درصد متقاضیان پولی",
            kpis["paid_applicant_percent"],
            f"متقاضی یکتا ÷ {denominator} مصاحبه تکمیل‌شده × 100",
        ),
        (
            "درخواست خرید یا ارتقا",
            kpis["purchase_or_upgrade_requests"],
            "تعداد درخواست سرویس-اشتراک جدید یا ارتقا",
        ),
        (
            "تأمین هزینه اشتراک شخصی",
            kpis["personal_subscriptions_needing_company_funding"],
            "جدا از خرید یا ارتقای اشتراک",
        ),
    ]
    for item in stats:
        _row(wb["Statistics"], list(item))
    application_settings = next(
        (
            row.get("value", {})
            for row in snapshot.get("app_settings", [])
            if row.get("key") == "application"
        ),
        {},
    )
    if isinstance(application_settings, dict):
        _row(
            wb["Statistics"],
            [
                "نام برنامه",
                application_settings.get("application_name", application_settings.get("name", "")),
                "تنظیم سراسری",
            ],
        )
        _row(
            wb["Statistics"],
            ["نام سازمان", application_settings.get("organization_name", ""), "تنظیم سراسری"],
        )
    generated_at = datetime.now(UTC).strftime("%Y-%m-%d %H:%M:%S UTC")
    _row(wb["Statistics"], ["زمان تهیه خروجی", generated_at, "زمان UTC"])

    for sheet in wb.worksheets:
        for column in range(1, sheet.max_column + 1):
            header_len = len(_text(sheet.cell(row=1, column=column).value))
            longest = max(
                (
                    len(_text(sheet.cell(row=row, column=column).value))
                    for row in range(2, sheet.max_row + 1)
                ),
                default=0,
            )
            sheet.column_dimensions[sheet.cell(row=1, column=column).column_letter].width = min(
                max(14, header_len + 3, min(longest + 2, 42)), 46
            )
        if sheet.max_row > 1:
            sheet.auto_filter.ref = (
                f"A1:{sheet.cell(row=1, column=sheet.max_column).column_letter}{sheet.max_row}"
            )
        for row in sheet.iter_rows(min_row=2):
            for cell in row:
                cell.border = THIN_BORDER
    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


def _validate_backup(backup: Any) -> tuple[dict[str, list[dict[str, Any]]], str]:
    if not isinstance(backup, dict) or backup.get("schema_version") != SCHEMA_VERSION:
        raise HTTPException(status_code=422, detail="نسخه یا قالب فایل پشتیبان پشتیبانی نمی‌شود.")
    tables = backup.get("tables")
    if not isinstance(tables, dict) or set(tables) != set(SNAPSHOT_TABLES):
        raise HTTPException(
            status_code=422, detail="همه جدول‌های لازم باید در فایل پشتیبان موجود باشند."
        )
    total_rows = 0
    clean: dict[str, list[dict[str, Any]]] = {}
    for table in SNAPSHOT_TABLES:
        rows = tables[table]
        if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
            raise HTTPException(status_code=422, detail=f"ساختار جدول {table} معتبر نیست.")
        total_rows += len(rows)
        clean[table] = rows
    if total_rows > 100_000:
        raise HTTPException(
            status_code=413, detail="تعداد ردیف‌های فایل پشتیبان از حد مجاز بیشتر است."
        )
    primary_keys = {
        table: ("id",)
        for table in (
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
        )
    }
    primary_keys.update(
        {
            "interview_service_features": ("interview_service_id", "feature_id", "intent"),
            "interview_service_purposes": ("interview_service_id", "purpose_id", "intent"),
            "app_settings": ("key",),
        }
    )

    def normalized_uuid(value: Any, label: str) -> str:
        try:
            return str(UUID(str(value)))
        except (ValueError, TypeError, AttributeError) as error:
            raise HTTPException(status_code=422, detail=f"شناسه {label} معتبر نیست.") from error

    indexes: dict[str, dict[str, dict[str, Any]]] = {}
    for table, key_fields in primary_keys.items():
        index: dict[str, dict[str, Any]] = {}
        for row in clean[table]:
            if any(row.get(field) is None for field in key_fields):
                raise HTTPException(status_code=422, detail=f"کلید اصلی جدول {table} ناقص است.")
            key = "|".join(
                normalized_uuid(row[field], table)
                if field == "id" or field.endswith("_id")
                else str(row[field])
                for field in key_fields
            )
            if key in index:
                raise HTTPException(status_code=422, detail=f"کلید اصلی جدول {table} تکراری است.")
            index[key] = row
        indexes[table] = index

    id_tables = set(primary_keys) - {
        "interview_service_features",
        "interview_service_purposes",
        "app_settings",
    }
    ids: dict[str, set[str]] = {}
    for table in id_tables:
        ids[table] = set()
        for row in clean[table]:
            row_id = normalized_uuid(row["id"], table)
            if row_id in ids[table]:
                raise HTTPException(status_code=422, detail=f"شناسه جدول {table} تکراری است.")
            ids[table].add(row_id)

    def require_fk(table: str, field: str, parent: str, *, nullable: bool = False) -> None:
        for row in clean[table]:
            value = row.get(field)
            if value is None and nullable:
                continue
            normalized = normalized_uuid(value, f"{table}.{field}")
            if normalized not in ids[parent]:
                raise HTTPException(
                    status_code=422, detail=f"ارجاع {table}.{field} به داده موجود نیست."
                )

    for table, field, parent, nullable in (
        ("ai_services", "category_id", "ai_categories", False),
        ("ai_features", "service_id", "ai_services", False),
        ("ai_plans", "service_id", "ai_services", False),
        ("employees", "department_id", "departments", True),
        ("employees", "job_title_id", "job_titles", True),
        ("interviews", "employee_id", "employees", False),
        ("interview_ai_services", "interview_id", "interviews", False),
        ("interview_ai_services", "service_id", "ai_services", False),
        ("interview_service_features", "interview_service_id", "interview_ai_services", False),
        ("interview_service_features", "service_id", "ai_services", False),
        ("interview_service_features", "feature_id", "ai_features", False),
        ("interview_service_purposes", "interview_service_id", "interview_ai_services", False),
        ("interview_service_purposes", "purpose_id", "usage_purposes", False),
    ):
        require_fk(table, field, parent, nullable=nullable)

    for table, field in (
        ("interview_ai_services", "current_plan_id"),
        ("interview_ai_services", "requested_plan_id"),
    ):
        require_fk(table, field, "ai_plans", nullable=True)
        for answer in clean[table]:
            plan_id = answer.get(field)
            if plan_id and normalized_uuid(
                indexes["ai_plans"][normalized_uuid(plan_id, field)]["service_id"], field
            ) != normalized_uuid(answer["service_id"], "service_id"):
                raise HTTPException(
                    status_code=422, detail="اشتراک انتخاب‌شده متعلق به سرویس دیگری است."
                )

    interviews = clean["interviews"]
    employee_interviews = [normalized_uuid(row["employee_id"], "employee_id") for row in interviews]
    if len(employee_interviews) != len(set(employee_interviews)):
        raise HTTPException(status_code=422, detail="برای هر کارمند فقط یک مصاحبه مجاز است.")
    answers = {
        normalized_uuid(row["id"], "interview_ai_services"): row
        for row in clean["interview_ai_services"]
    }
    for table, parent_field, own_field in (
        ("interview_service_features", "interview_service_id", "service_id"),
        ("interview_service_purposes", "interview_service_id", None),
    ):
        for row in clean[table]:
            answer = answers[normalized_uuid(row[parent_field], parent_field)]
            if own_field and normalized_uuid(answer["service_id"], "service_id") != normalized_uuid(
                row[own_field], own_field
            ):
                raise HTTPException(status_code=422, detail="قابلیت به سرویس دیگری تعلق دارد.")
            if own_field:
                feature = indexes["ai_features"][normalized_uuid(row["feature_id"], "feature_id")]
                if normalized_uuid(feature["service_id"], "service_id") != normalized_uuid(
                    row[own_field], own_field
                ):
                    raise HTTPException(
                        status_code=422, detail="قابلیت انتخاب‌شده متعلق به سرویس دیگری است."
                    )
    canonical = json.dumps(
        backup, ensure_ascii=False, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")
    if len(canonical) > MAX_BACKUP_BYTES:
        raise HTTPException(status_code=413, detail="حجم فایل پشتیبان از ۲۰ مگابایت بیشتر است.")
    return clean, hashlib.sha256(canonical).hexdigest()


@router.get("/exports/excel", tags=["exports"])
async def export_excel(
    employee_id: UUID | None = None,
    department_id: UUID | None = None,
    job_title_id: UUID | None = None,
    service_id: UUID | None = None,
    usage_type: str | None = Query(
        default=None,
        pattern="^(work_only|mostly_work|equal_work_personal|mostly_personal|personal_only|not_using)$",
    ),
    current_plan_id: UUID | None = None,
    requested_plan_id: UUID | None = None,
    status_filter: str | None = Query(default=None, alias="status", pattern="^(draft|completed)$"),
    date_from: date | None = None,
    date_to: date | None = None,
    q: str | None = Query(default=None, max_length=100),
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> StreamingResponse:
    snapshot = await _filtered_snapshot(
        context,
        {
            "employee_id": employee_id,
            "department_id": department_id,
            "job_title_id": job_title_id,
            "service_id": service_id,
            "usage_type": usage_type,
            "current_plan_id": current_plan_id,
            "requested_plan_id": requested_plan_id,
            "status": status_filter,
            "date_from": date_from.isoformat() if date_from else None,
            "date_to": date_to.isoformat() if date_to else None,
            "q": q,
        },
    )
    buffer = build_excel(snapshot)
    filename = f"ai-needs-{datetime.now(UTC):%Y%m%dT%H%M%SZ}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
        },
    )


@router.get("/backup/json", tags=["backup"])
async def download_backup(
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> StreamingResponse:  # noqa: B008
    snapshot = await _filtered_snapshot(context, {})
    backup = {
        "product": "ai-needs-survey",
        "schema_version": SCHEMA_VERSION,
        "generated_at": datetime.now(UTC).isoformat(),
        "tables": {table: snapshot[table] for table in SNAPSHOT_TABLES},
    }
    data = json.dumps(backup, ensure_ascii=False, indent=2).encode("utf-8")
    checksum = hashlib.sha256(data).hexdigest()
    filename = f"ai-needs-backup-{datetime.now(UTC):%Y%m%dT%H%M%SZ}.json"
    return StreamingResponse(
        BytesIO(data),
        media_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
            "X-Backup-SHA256": checksum,
        },
    )


@router.post("/backup/validate", tags=["backup"])
async def validate_backup(
    request: Request,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:  # noqa: B008
    backup = await _read_backup_request(request)
    _, checksum = _validate_backup(backup)
    counts = {table: len(rows) for table, rows in backup["tables"].items()}
    return {
        "valid": True,
        "schema_version": SCHEMA_VERSION,
        "checksum": checksum,
        "counts": counts,
        "will_replace_all_data": True,
    }


@router.post("/backup/restore", tags=["backup"])
async def restore_backup(
    request: Request,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    request_body = await _read_backup_request(request)
    if request_body.get("confirm_phrase") != "RESTORE":
        raise HTTPException(status_code=428, detail="عبارت تأیید RESTORE وارد نشده است.")
    backup = request_body.get("backup")
    _validate_backup(backup)
    try:
        result = await gateway.rpc(
            "restore_full_backup", context["access_token"], {"p_backup": backup, "p_confirm": True}
        )
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        _api_error(error)
    return {
        "restored": True,
        "result": result,
        "warning": "همه داده‌های جاری برنامه با فایل پشتیبان جایگزین شدند.",
    }
