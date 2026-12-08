# مستند API

Backend با FastAPI در `/api` ارائه می‌شود. مستند تعاملی محلی در `/api/docs` است. به‌جز Health Check و نمونه Excel Phase 0، همه مسیرها به توکن Bearer مدیر و RLS نیاز دارند.

## سلامت و نشست

| روش | مسیر | شرح |
|---|---|---|
| GET | `/api/health` | عمومی؛ فقط `{"status":"ok"}` |
| GET | `/api/auth/me` | اعتبارسنجی JWT و allowlist مدیر |
| GET | `/api/supabase/check` | آزمون Auth، allowlist و خواندن `app_settings` از مسیر RLS |
| GET | `/api/phase0/sample.xlsx` | داده فرضی؛ فقط با `ENABLE_PHASE0_ROUTES=true` و غیر Production |

## اطلاعات پایه و کارکنان

- `GET /api/reference` اطلاعات واحدها، عنوان شغلی، دسته‌بندی، سرویس، قابلیت، اشتراک و کاربرد را برمی‌گرداند؛ شامل گزینه‌های غیرفعال برای نمایش پاسخ‌های پیشین.
- `GET /api/employees?q=&department_id=&status=&limit=&offset=` فهرست را صفحه‌بندی می‌کند؛ پیش‌فرض 50 و حداکثر 200 ردیف در هر صفحه. برای رعایت `max_rows=1000` از صفحه‌بندی PostgREST در سمت Backend استفاده می‌شود.
- `POST /api/employees` با `full_name`, `department_id?`, `job_title_id?`، RPC تراکنشی `create_employee_with_interview` را صدا می‌زند و کارمند و یک مصاحبه پیش‌نویس را اتمی ایجاد می‌کند.
- `GET /api/employees/{id}` جزئیات کارمند؛ `PATCH` ویرایش؛ `DELETE ?confirm=true` حذف کارمند، مصاحبه و پاسخ‌های وابسته طبق FK آبشاری.
- `POST /api/master/{resource}` و `PATCH /api/master/{resource}/{id}` برای CRUD کاتالوگ. منابع: `departments`, `job-titles`, `categories`, `services`, `features`, `plans`, `purposes`.
- `DELETE /api/master/{resource}/{id}` اطلاعات را حذف فیزیکی نمی‌کند؛ رکورد را غیرفعال می‌کند تا پاسخ‌های قدیمی محفوظ بمانند.

## مصاحبه

- `GET /api/employees/{id}/interview` مصاحبه و پاسخ‌های سرویس/قابلیت/کاربرد را می‌دهد.
- `POST /api/employees/{id}/interview` برای کارمند باقی‌مانده‌ای که مصاحبه‌اش حذف شده، یک پیش‌نویس جدید می‌سازد؛ قید یکتا از ساخت مصاحبه دوم جلوگیری می‌کند.
- `PUT /api/employees/{id}/interview` پیش‌نویس یا مصاحبه تکمیل‌شده را با نسخه مورد انتظار و به‌صورت اتمی ذخیره می‌کند. پاسخ شامل `expected_version`, اطلاعات کارمند، `confirmed_no_ai_need`, `status`, `services[]` و `features[]`/`purposes[]` است. هر feature و purpose دارای `intent=used|needed` است.
- اختلاف نسخه با `409` پاسخ داده می‌شود و مرورگر نباید تغییر دستگاه دیگر را بی‌صدا بازنویسی کند.
- `DELETE /api/employees/{id}/interview?confirm=true` فقط مصاحبه و پاسخ‌هایش را حذف می‌کند؛ کارمند باقی می‌ماند و می‌تواند مصاحبه تازه بگیرد.

## داشبورد و تنظیمات

- `GET /api/dashboard` از فیلترهای `department_id`, `job_title_id`, `service_id`, `usage_type`, `current_plan_id`, `requested_plan_id`, `status`, `date_from`, `date_to`, `q` پشتیبانی می‌کند.
- متریک‌های تصمیم خرید فقط از مصاحبه تکمیل‌شده محاسبه می‌شوند؛ درصد متقاضیان پولی مخرج مصاحبه‌های تکمیل‌شده فیلترشده را دارد. هزینه نامشخص `null` است و ارزها به‌صورت جدا نگه داشته می‌شوند.
- `GET /api/settings` تنظیمات سراسری را می‌خواند؛ `PUT /api/settings/application` با `application_name`, `organization_name`, `description` آن را به‌روزرسانی می‌کند.

## Excel و JSON

- `GET /api/exports/excel` خروجی هشت Sheet را می‌سازد. پارامترهای فیلتر داشبورد به‌علاوه `employee_id` برای خروجی تک‌کارمند را می‌پذیرد.
- `GET /api/backup/json` همه جدول‌های داده‌ای را با `schema_version` و زمان تولید خروجی می‌دهد.
- `POST /api/backup/validate` ساختار، کلیدها، شناسه‌ها و روابط Foreign Key/سرویس را قبل از تغییر داده بررسی می‌کند. Frontend درخواست را با `Content-Encoding: gzip` می‌فرستد؛ حجم خام Backup حداکثر ۲۰ MiB و درخواست فشرده حداکثر ۴ MiB است تا با حد پیش‌فرض Function Vercel سازگار بماند.
- `POST /api/backup/restore` بدنه `{ "backup": {...}, "confirm_phrase": "RESTORE" }` می‌گیرد. بازیابی کامل و تراکنشی است و داده‌های فعلی را جایگزین می‌کند؛ ادغام جزئی پشتیبانی نمی‌شود.

در هیچ مسیر خروجی، داده پایگاه داده پس از ساخت فایل تغییر یا حذف نمی‌شود. اطلاعات مجاز مدیران (`admin_users`) در فایل Backup برنامه قرار نمی‌گیرد و Restore آن allowlist را تغییر نمی‌دهد.


## اصلاحیه پاسخ‌های اختیاری — 2026-12-08

طبق درخواست جدید مالک، به‌جز نام کارمند (برای شناسایی رکورد)، انتخاب سرویس و همه جزئیات پرسشنامه اختیاری‌اند. ثبت نهایی با پاسخ‌های خالی مجاز است و completed به معنی پایان ثبت مدیر است، نه پاسخ‌داشتن همه سؤال‌ها. پاسخ خالی null می‌ماند؛ با عدم استفاده یا عدم نیاز برابر نیست. سؤال کاربرد اکنون «برای چه کاری استفاده می‌کند؟» و پیشنهاد کار دیگر «برای چه کار دیگری می‌تواند مفید باشد؟» است؛ تفکیک داده‌های فعلی و پیشنهادی برای حفظ پاسخ‌های قبلی و گزارش‌ها باقی است. مراحل پاسخ‌نداده با «اختیاری / بدون پاسخ» مشخص می‌شوند. قیود تعلق قابلیت/اشتراک به سرویس، امنیت و کنترل نسخه همچنان برقرارند.

Migration افزایشی `supabase/migrations/202612080001_optional_interview_answers.sql` باید پس از Migrationهای قبلی در Supabase SQL Editor اجرا شود؛ حذف جدول یا بازاجرای schema اولیه لازم نیست. این فایل فقط تابع اعتبارسنجی ثبت نهایی را جایگزین می‌کند و رکوردهای قبلی را تغییر نمی‌دهد. سپس کد جدید Push/Deploy شود. اعمال روی Supabase/Vercel هنوز انجام نشده است.

تست محلی: Build و TypeScript موفق؛ Ruff و ESLint موفق؛ Python برابر 48 passed و 1 skipped؛ Migration جدید و 35 assertion SQL روی PostgreSQL موقت موفق، شامل ثبت نهایی فقط با نام، سرویس بدون جزئیات و استفاده/نیاز بدون قابلیت/کاربرد/اشتراک. pgTAP نصب نبود و assertion compatibility استفاده شد. پاسخ‌های فاقد usage در داشبورد و Excel به عنوان کاربر یا عدم استفاده قطعی طبقه‌بندی نمی‌شوند.
