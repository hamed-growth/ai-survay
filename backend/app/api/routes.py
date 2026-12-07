from __future__ import annotations

from datetime import UTC, datetime
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from backend.app.api.dependencies import gateway, get_access_token, require_admin
from backend.app.core.config import settings
from backend.app.core.errors import SupabaseNotConfigured, SupabaseRequestError

router = APIRouter(prefix="/api")


@router.get("/health", tags=["health"])
def health() -> dict[str, str]:
    """Public liveness endpoint; deliberately contains no deployment or database details."""
    return {"status": "ok"}


@router.get("/auth/me", tags=["auth"])
async def current_admin(admin: dict[str, str] = Depends(require_admin)) -> dict[str, str]:  # noqa: B008
    return {"user_id": admin["user_id"], "email": admin["email"]}


@router.get("/supabase/check", tags=["integrations"])
async def check_supabase(access_token: str = Depends(get_access_token)) -> dict[str, object]:
    try:
        await gateway.check_database(access_token)
    except SupabaseNotConfigured as error:
        raise HTTPException(status_code=503, detail="تنظیم اتصال Supabase کامل نیست") from error
    except SupabaseRequestError as error:
        if error.status_code in {401, 403}:
            raise HTTPException(
                status_code=error.status_code,
                detail="مجوز مدیر یا RLS تأیید نشد",
            ) from error
        raise HTTPException(
            status_code=502,
            detail="خواندن آزمایشی app_settings ناموفق بود",
        ) from error
    return {"ok": True, "message": "Auth، دسترسی مدیر و خواندن مجاز RLS بررسی شد."}


@router.get("/phase0/sample.xlsx", tags=["phase0"], include_in_schema=True)
def sample_excel() -> Response:
    if settings.is_production or not settings.enable_phase0_routes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    generated_at = datetime.now(UTC)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "آزمون"
    sheet.sheet_view.rightToLeft = True
    sheet.append(["خروجی آزمایشی Phase 0"])
    sheet.append(["زمان تهیه خروجی (UTC)", generated_at.strftime("%Y-%m-%d %H:%M:%S")])
    sheet.append(["نوع داده", "مقدار"])
    sheet.append(["پیام", "این فایل فقط داده فرضی دارد؛ هیچ اطلاعات کارکنانی در آن نیست."])
    sheet.append(["ورودی متنی آزمایشی", "'=1+1"])
    header_fill = PatternFill("solid", fgColor="5146D8")
    for cell in sheet[3]:
        cell.fill = header_fill
        cell.font = Font(color="FFFFFF", bold=True)
        cell.alignment = Alignment(horizontal="right", vertical="center")
    for row in sheet.iter_rows():
        for cell in row:
            cell.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
    sheet.column_dimensions["A"].width = 28
    sheet.column_dimensions["B"].width = 76
    sheet.freeze_panes = "A4"
    sheet.auto_filter.ref = "A3:B5"
    buffer = BytesIO()
    workbook.save(buffer)
    buffer.seek(0)
    filename = f"phase0-sample-{generated_at:%Y%m%dT%H%M%SZ}.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
