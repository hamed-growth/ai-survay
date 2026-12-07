# مستند API

FastAPI مسیرهای پایه در `/api` ارائه می‌کند. مستند تعاملی محلی: `/api/docs`.

## Phase 0

- `GET /api/health`: عمومی؛ فقط `{"status":"ok"}`، بدون نشانی دیتابیس یا جزئیات محیط.
- `GET /api/auth/me`: نیازمند Bearer JWT؛ بازگرداندن شناسه/ایمیل مدیر پس از احراز.
- `GET /api/supabase/check`: نیازمند JWT مدیر؛ احراز Auth و خواندن `app_settings` تحت RLS.
- `GET /api/phase0/sample.xlsx`: داده فرضی؛ فقط با `ENABLE_PHASE0_ROUTES=true` و خارج از production.

## API نهایی برنامه

مسیرهای کارمند، مصاحبه، catalog، analytics، reports، Excel، JSON backup و settings هم‌زمان با پیاده‌سازی هر فاز به این سند اضافه خواهند شد. تمام عملیات داده حساس پشت JWT و RLS هستند. تغییر مصاحبه با `version` انجام می‌شود تا تعارض همگام‌سازی بی‌صدا بازنویسی نشود.
