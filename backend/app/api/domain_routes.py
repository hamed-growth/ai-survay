from __future__ import annotations

import asyncio
import unicodedata
from collections.abc import Mapping
from datetime import date
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from backend.app.api.dependencies import gateway, get_admin_context
from backend.app.api.schemas import ApplicationSettingsInput, EmployeeInput, InterviewSave
from backend.app.core.errors import SupabaseNotConfigured, SupabaseRequestError
from backend.app.services.analytics import analyze_workspace

router = APIRouter(prefix="/api")

MASTER_TABLES = {
    "departments": "departments",
    "job-titles": "job_titles",
    "categories": "ai_categories",
    "services": "ai_services",
    "features": "ai_features",
    "plans": "ai_plans",
    "purposes": "usage_purposes",
}
MASTER_FIELDS: dict[str, set[str]] = {
    "departments": {"name", "is_active"},
    "job-titles": {"name", "is_active"},
    "categories": {"slug", "name_fa", "name_en", "description", "sort_order", "is_active"},
    "services": {
        "slug",
        "category_id",
        "name_fa",
        "name_en",
        "logo_url",
        "description",
        "website_url",
        "features_applicable",
        "is_active",
    },
    "features": {
        "service_id",
        "name_fa",
        "name_en",
        "description",
        "source_url",
        "is_active",
    },
    "plans": {
        "service_id",
        "name_fa",
        "name_en",
        "plan_type",
        "is_active",
        "price_amount",
        "currency",
        "billing_period",
        "comparison_group",
        "tier_rank",
        "source_url",
        "price_verified_at",
    },
    "purposes": {"name_fa", "name_en", "is_active"},
}


def _token(context: Mapping[str, str]) -> str:
    return context["access_token"]


def _raise_api_error(error: SupabaseRequestError) -> None:
    if error.status_code in {401, 403}:
        raise HTTPException(status_code=error.status_code, detail="نشست مدیر معتبر نیست") from error
    if error.code == "40001":
        raise HTTPException(
            status_code=409, detail="مصاحبه روی دستگاه دیگری تغییر کرده است؛ اطلاعات را تازه کنید"
        ) from error
    if error.status_code == 404 or error.code == "P0002":
        raise HTTPException(status_code=404, detail="اطلاعات درخواستی پیدا نشد") from error
    if error.code == "23505":
        raise HTTPException(
            status_code=409, detail="این گزینه با اطلاعات موجود تداخل دارد"
        ) from error
    if error.code in {"23503", "23514", "22P02", "22023"}:
        raise HTTPException(
            status_code=422, detail="اطلاعات با گزینه‌های موجود سازگار نیست"
        ) from error
    if error.status_code in {400, 409}:
        raise HTTPException(
            status_code=409, detail="درخواست با وضعیت فعلی اطلاعات سازگار نیست"
        ) from error
    raise HTTPException(status_code=502, detail="ارتباط امن با پایگاه داده انجام نشد") from error


async def _db(
    method: str,
    table: str,
    context: Mapping[str, str],
    *,
    params: dict[str, str] | None = None,
    body: Any = None,
    prefer: str = "return=representation",
) -> Any:
    try:
        return await gateway.request(
            method,
            f"/rest/v1/{table}",
            _token(context),
            params=params,
            json_body=body,
            prefer=prefer,
        )
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        _raise_api_error(error)


async def _db_all(table: str, context: Mapping[str, str]) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    page_size = 1000
    offset = 0
    while True:
        order_by = {
            "interview_service_features": "interview_service_id.asc,feature_id.asc,intent.asc",
            "interview_service_purposes": "interview_service_id.asc,purpose_id.asc,intent.asc",
        }.get(table, "id.asc")
        page = await _db(
            "GET",
            table,
            context,
            params={
                "select": "*",
                "order": order_by,
                "limit": str(page_size),
                "offset": str(offset),
            },
        )
        results.extend(page)
        if len(page) < page_size:
            return results
        offset += page_size


@router.get("/reference", tags=["master-data"])
async def reference_data(context: dict[str, str] = Depends(get_admin_context)) -> dict[str, Any]:  # noqa: B008
    token = _token(context)
    tables = {
        "departments": ("departments", "id,name,is_active", "name"),
        "job_titles": ("job_titles", "id,name,is_active", "name"),
        "categories": (
            "ai_categories",
            "id,slug,name_fa,name_en,description,sort_order,is_active",
            "sort_order",
        ),
        "services": (
            "ai_services",
            "id,slug,category_id,name_fa,name_en,logo_url,description,website_url,features_applicable,is_active",
            "name_fa",
        ),
        "features": (
            "ai_features",
            "id,service_id,name_fa,name_en,description,source_url,is_active",
            "name_fa",
        ),
        "plans": (
            "ai_plans",
            "id,service_id,name_fa,name_en,plan_type,is_active,price_amount,currency,billing_period,comparison_group,tier_rank,source_url,price_verified_at",
            "tier_rank",
        ),
        "purposes": ("usage_purposes", "id,name_fa,name_en,is_active", "name_fa"),
    }
    result: dict[str, Any] = {}
    try:
        keys = list(tables)
        rows = await asyncio.gather(
            *(
                gateway.request(
                    "GET",
                    f"/rest/v1/{table}",
                    token,
                    params={
                        "select": fields,
                        "order": f"{order}.asc",
                        "limit": "2000",
                    },
                )
                for table, fields, order in tables.values()
            )
        )
        result = dict(zip(keys, rows, strict=True))
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        _raise_api_error(error)
    return result


@router.get("/dashboard", tags=["analytics"])
async def dashboard(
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
) -> dict[str, Any]:
    tables = (
        "employees",
        "interviews",
        "interview_ai_services",
        "interview_service_features",
        "interview_service_purposes",
        "ai_services",
        "ai_plans",
        "ai_features",
        "usage_purposes",
        "departments",
        "job_titles",
    )
    loaded = await asyncio.gather(*(_db_all(table, context) for table in tables))
    snapshot = dict(zip(tables, loaded, strict=True))
    snapshot.update(
        {
            "services": snapshot.pop("ai_services"),
            "plans": snapshot.pop("ai_plans"),
            "features": snapshot.pop("ai_features"),
            "purposes": snapshot.pop("usage_purposes"),
        }
    )
    if q:
        term = " ".join(q.casefold().split())
        matching = {
            row["id"] for row in snapshot["employees"] if term in row["full_name"].casefold()
        }
        snapshot["employees"] = [row for row in snapshot["employees"] if row["id"] in matching]
        snapshot["interviews"] = [
            row for row in snapshot["interviews"] if row["employee_id"] in matching
        ]
    filters = {
        "department_id": str(department_id) if department_id else None,
        "job_title_id": str(job_title_id) if job_title_id else None,
        "service_id": str(service_id) if service_id else None,
        "usage_type": usage_type,
        "current_plan_id": str(current_plan_id) if current_plan_id else None,
        "requested_plan_id": str(requested_plan_id) if requested_plan_id else None,
        "status": status_filter,
        "date_from": date_from.isoformat() if date_from else None,
        "date_to": date_to.isoformat() if date_to else None,
    }
    return analyze_workspace(
        snapshot, {key: value for key, value in filters.items() if value is not None}
    )


@router.get("/employees", tags=["employees"])
async def list_employees(
    q: str | None = Query(default=None, max_length=100),
    department_id: UUID | None = None,
    status_filter: str | None = Query(default=None, alias="status", pattern="^(draft|completed)$"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    employees = await _db_all("employees", context)
    if q and (term := " ".join(q.casefold().split())):
        employees = [row for row in employees if term in row["full_name"].casefold()]
    if department_id:
        employees = [
            row for row in employees if str(row.get("department_id")) == str(department_id)
        ]
    ids = [row["id"] for row in employees]
    interviews = await _db_all("interviews", context) if ids else []
    interview_by_employee = {row["employee_id"]: row for row in interviews}
    rows = [
        {**employee, "interview": interview_by_employee.get(employee["id"])}
        for employee in employees
    ]
    if status_filter:
        rows = [
            row for row in rows if row["interview"] and row["interview"]["status"] == status_filter
        ]
    rows.sort(
        key=lambda row: str(
            (row.get("interview") or {}).get("updated_at") or row.get("updated_at") or ""
        ),
        reverse=True,
    )
    total = len(rows)
    return {
        "items": rows[offset : offset + limit],
        "limit": limit,
        "offset": offset,
        "count": total,
    }


@router.post("/employees", status_code=status.HTTP_201_CREATED, tags=["employees"])
async def create_employee(
    payload: EmployeeInput,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    try:
        return await gateway.rpc(
            "create_employee_with_interview",
            _token(context),
            {
                "p_full_name": payload.full_name,
                "p_department_id": str(payload.department_id) if payload.department_id else None,
                "p_job_title_id": str(payload.job_title_id) if payload.job_title_id else None,
            },
        )
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        _raise_api_error(error)


@router.get("/employees/{employee_id}", tags=["employees"])
async def get_employee(
    employee_id: UUID,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    rows = await _db(
        "GET",
        "employees",
        context,
        params={
            "select": "id,full_name,department_id,job_title_id,created_at,updated_at",
            "id": f"eq.{employee_id}",
            "limit": "1",
        },
    )
    if not rows:
        raise HTTPException(status_code=404, detail="کارمند پیدا نشد")
    return rows[0]


@router.patch("/employees/{employee_id}", tags=["employees"])
async def update_employee(
    employee_id: UUID,
    payload: EmployeeInput,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    rows = await _db(
        "PATCH",
        f"employees?id=eq.{employee_id}",
        context,
        body=payload.model_dump(mode="json"),
    )
    if not rows:
        raise HTTPException(status_code=404, detail="کارمند پیدا نشد")
    return rows[0]


@router.delete("/employees/{employee_id}", tags=["employees"])
async def delete_employee(
    employee_id: UUID,
    confirm: bool = Query(default=False),
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, bool]:
    if not confirm:
        raise HTTPException(
            status_code=428, detail="برای حذف کارمند و مصاحبه وابسته، تأیید لازم است"
        )
    rows = await _db("DELETE", f"employees?id=eq.{employee_id}", context)
    if not rows:
        raise HTTPException(status_code=404, detail="کارمند پیدا نشد")
    return {"deleted": True}


@router.get("/employees/{employee_id}/interview", tags=["interviews"])
async def get_interview(
    employee_id: UUID,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    rows = await _db(
        "GET",
        "interviews",
        context,
        params={
            "select": (
                "*,interview_ai_services(*,interview_service_features(*),"
                "interview_service_purposes(*))"
            ),
            "employee_id": f"eq.{employee_id}",
            "limit": "1",
        },
    )
    if not rows:
        raise HTTPException(status_code=404, detail="مصاحبه پیدا نشد")
    return rows[0]


@router.post(
    "/employees/{employee_id}/interview",
    status_code=status.HTTP_201_CREATED,
    tags=["interviews"],
)
async def create_interview_for_employee(
    employee_id: UUID,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    employee = await _db(
        "GET",
        "employees",
        context,
        params={"select": "id", "id": f"eq.{employee_id}", "limit": "1"},
    )
    if not employee:
        raise HTTPException(status_code=404, detail="کارمند پیدا نشد")
    rows = await _db("POST", "interviews", context, body={"employee_id": str(employee_id)})
    return rows[0]


@router.put("/employees/{employee_id}/interview", tags=["interviews"])
async def save_interview(
    employee_id: UUID,
    payload: InterviewSave,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    request_payload = {
        "p_employee_id": str(employee_id),
        "p_expected_version": payload.expected_version,
        "p_employee": payload.employee.model_dump(mode="json"),
        "p_confirmed_no_ai_need": payload.confirmed_no_ai_need,
        "p_status": payload.status,
        "p_services": [answer.model_dump(mode="json") for answer in payload.services],
    }
    try:
        result = await gateway.rpc("save_interview", _token(context), request_payload)
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        _raise_api_error(error)
    return result


@router.delete("/employees/{employee_id}/interview", tags=["interviews"])
async def delete_interview(
    employee_id: UUID,
    confirm: bool = Query(default=False),
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, bool]:
    if not confirm:
        raise HTTPException(status_code=428, detail="برای حذف پاسخ‌های مصاحبه، تأیید لازم است")
    rows = await _db("DELETE", f"interviews?employee_id=eq.{employee_id}", context)
    if not rows:
        raise HTTPException(status_code=404, detail="مصاحبه پیدا نشد")
    return {"deleted": True}


def _name_key(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def _master_payload(
    resource: str, payload: dict[str, Any], *, partial: bool = False
) -> dict[str, Any]:
    allowed = MASTER_FIELDS[resource]
    clean = {key: value for key, value in payload.items() if key in allowed}
    if len(clean) != len(payload):
        raise HTTPException(status_code=422, detail="فیلد ناشناخته در اطلاعات پایه وجود دارد")
    if not partial:
        required = {
            "departments": {"name"},
            "job-titles": {"name"},
            "categories": {"slug", "name_fa"},
            "services": {"slug", "category_id", "name_fa", "name_en"},
            "features": {"service_id", "name_fa"},
            "plans": {"service_id", "name_fa", "plan_type"},
            "purposes": {"name_fa"},
        }[resource]
        if missing := required - clean.keys():
            raise HTTPException(
                status_code=422, detail=f"فیلدهای الزامی وارد نشده‌اند: {', '.join(sorted(missing))}"
            )
    name = clean.get("name") or clean.get("name_fa")
    if name:
        clean["name_key"] = _name_key(name)
    elif "name_key" in clean:
        clean.pop("name_key")
    return clean


@router.post("/master/{resource}", status_code=status.HTTP_201_CREATED, tags=["master-data"])
async def create_master_record(
    resource: str,
    payload: dict[str, Any],
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    table = MASTER_TABLES.get(resource)
    if not table:
        raise HTTPException(status_code=404, detail="نوع اطلاعات پایه شناخته‌شده نیست")
    rows = await _db("POST", table, context, body=_master_payload(resource, payload))
    return rows[0]


@router.patch("/master/{resource}/{record_id}", tags=["master-data"])
async def update_master_record(
    resource: str,
    record_id: UUID,
    payload: dict[str, Any],
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    table = MASTER_TABLES.get(resource)
    if not table:
        raise HTTPException(status_code=404, detail="نوع اطلاعات پایه شناخته‌شده نیست")
    clean = _master_payload(resource, payload, partial=True)
    rows = await _db("PATCH", f"{table}?id=eq.{record_id}", context, body=clean)
    if not rows:
        raise HTTPException(status_code=404, detail="گزینه پیدا نشد")
    return rows[0]


@router.delete("/master/{resource}/{record_id}", tags=["master-data"])
async def deactivate_master_record(
    resource: str,
    record_id: UUID,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    table = MASTER_TABLES.get(resource)
    if not table:
        raise HTTPException(status_code=404, detail="نوع اطلاعات پایه شناخته‌شده نیست")
    rows = await _db("PATCH", f"{table}?id=eq.{record_id}", context, body={"is_active": False})
    if not rows:
        raise HTTPException(status_code=404, detail="گزینه پیدا نشد")
    return rows[0]


@router.get("/settings", tags=["settings"])
async def get_settings(context: dict[str, str] = Depends(get_admin_context)) -> dict[str, Any]:  # noqa: B008
    rows = await _db(
        "GET",
        "app_settings",
        context,
        params={"select": "key,value,updated_at", "order": "key.asc"},
    )
    return {
        "settings": {row["key"]: row["value"] for row in rows},
        "updated_at": {row["key"]: row["updated_at"] for row in rows},
    }


@router.put("/settings/application", tags=["settings"])
async def update_application_settings(
    payload: ApplicationSettingsInput,
    context: dict[str, str] = Depends(get_admin_context),  # noqa: B008
) -> dict[str, Any]:
    rows = await _db(
        "POST",
        "app_settings",
        context,
        params={"on_conflict": "key"},
        body={
            "key": "application",
            "value": payload.model_dump(),
            "updated_by": context["user_id"],
        },
        prefer="resolution=merge-duplicates,return=representation",
    )
    return rows[0]
