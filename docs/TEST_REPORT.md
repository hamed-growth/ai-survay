# گزارش تست

## اجرای نهایی محلی — 2026-12-07

| بررسی | نتیجه واقعی | جزئیات |
|---|---|---|
| Frontend ESLint | PASS | `npm run lint` بدون خطا |
| TypeScript | PASS | `npm run typecheck` بدون خطا |
| Vite Production Build | PASS | `npm run build` موفق؛ bundle نمودار به‌صورت chunk جدا ساخته شد |
| Backend Unit/API/Excel/Analytics/SQL | PASS | `.venv\Scripts\python.exe -m pytest -q`: 33 passed, 1 skipped |
| Ruff | PASS | `.venv\Scripts\ruff.exe check backend tests`: All checks passed |
| SQL parse | PASS | تست `pglast` همه Migrationها، Seed و تست‌های pgTAP را از نظر syntax پارس کرد؛ این اجرای SQL نیست |
| API auth smoke | PASS | `/api/health` برابر 200؛ داشبورد بدون Bearer برابر 401 |
| SPA deep route | PASS | درخواست HTTP به `/phase0/routing-check` با `Accept: text/html` برابر 200 و `index.html` داشت |
| Excel نمونه Phase 0 | PASS | HTTP 200، نوع MIME صحیح، امضای ZIP/XLSX برابر `504b`، 5,401 بایت |
| Build یکپارچه Backend + Frontend | PASS | `python build.py` موفق و `frontend/dist` ساخته شد |
| صفحه‌بندی بیش از max_rows | PASS | تست API با 1,001 کارمند فرضی، دریافت صفحه 1,001 و count برابر 1,001 را تأیید کرد |
| Excel امن و ۸ Sheet | PASS | تست نام/ترتیب ۸ Sheet، RTL، شناسه کارمند، Formula Injection، زمان تهیه و حفظ کارمند بدون پاسخ را بررسی کرد |
| Backup validation/gzip | PASS | پذیرش بدنه فشرده، رد بدنه بزرگ/zip bomb و روابط نامعتبر در تست Backend تأیید شد |
| Migration و Seed روی PostgreSQL محلی | PASS | PostgreSQL 18 موقت؛ دو Migration و Seed اجرا شدند؛ شمار Seed برابر 35 سرویس، 41 قابلیت و 35 پلن بود |
| RLS، قیود، RPC و Restore دیتابیس محلی | PASS | 32 assertion از چهار فایل SQL روی PostgreSQL اجرا شد؛ RLS با نقش‌های واقعی PostgreSQL، RPC ذخیره/تعارض و Restore کامل round-trip بررسی شدند. چون pgTAP نصب نبود از `tests/db/pgtap_compat.sql` استفاده شد. |
| Supabase Auth واقعی | SKIPPED | تست Integration به URL، توکن مدیر و پروژه واقعی نیاز دارد؛ اعتبار ورود زنده تأیید نشده است |
| Migration روی Supabase واقعی و pgTAP اصلی | NOT RUN | آزمون PostgreSQL محلی از Auth schema/تابع `auth.uid()` نمونه استفاده کرد؛ جایگزین اعتبارسنجی Supabase Auth و Migration میزبانی‌شده نیست |
| تست E2E/Responsive دیداری | NOT RUN | ورود مدیر Supabase و اجرای مرورگر/حساب آزمایشی فراهم نبود؛ Build و CSS به‌تنهایی تست دیداری محسوب نمی‌شوند |
| Vercel CLI Build/Deploy | NOT RUN | Vercel CLI و حساب/پروژه متصل در دسترس نبود؛ `python build.py` همان Deploy واقعی نیست |
| GitHub Actions | NOT RUN | workflow نوشته شده ولی Remote/Repository هنوز ساخته نشده است |
| Performance/load test | NOT RUN | خروجی Build فقط chunking را نشان می‌دهد؛ تست بار، زمان پاسخ داده واقعی و cold start انجام نشده است |

## بازاجرای این نوبت

- `npm run lint`: موفق، بدون خطا.
- `npm run typecheck`: موفق، بدون خطا.
- `npm run build`: موفق؛ 2,261 ماژول تبدیل و فایل‌های تولیدی ساخته شدند.
- `.venv\Scripts\ruff.exe check backend tests`: موفق، All checks passed.
- `.venv\Scripts\python.exe -m pytest -q`: موفق، 33 passed و 1 skipped در 1.55 ثانیه.
- `.venv\Scripts\python.exe build.py`: موفق و Build تولیدی Frontend در مسیر Vercel.
- `tests/db/run_local_postgres.ps1`: موفق؛ 32/32 assertion دیتابیس، شامل کنترل RLS/مجوز نقش‌ها، FK مرکب، حداکثر یک مدیر، یک مصاحبه برای کارمند، RPC مصاحبه، کنترل نسخه، پرداخت‌کننده و Restore کامل/رد فایل نامعتبر. Seed: 35 سرویس، 41 قابلیت، 35 پلن. کلاستر موقت PostgreSQL پس از تست متوقف و پاک شد.
- تلاش برای بازبینی دیداری با سرور محلی انجام شد؛ درخواست Loopback از PowerShell معطل ماند و مرورگر محلی خطای `ERR_CONNECTION_TIMED_OUT` داد. بنابراین تست دیداری انجام‌شده محسوب نمی‌شود. تست API از مسیر ASGI TestClient اجرا شده است.

## محدودیت محیط

- سیستم توسعه فعلی Windows، Python 3.15 و Node.js 22 است. Python هدف `pyproject.toml` و GitHub Actions روی 3.14 تنظیم شده؛ Runtime Vercel با Python 3.14 در این محیط اجرا نشده است.
- تست‌های محلی از داده‌های فرضی استفاده کرده‌اند.
- آزمون SQL روی PostgreSQL 18 محلی، Migration/Seed و Policyهای RLS را با نقش‌های PostgreSQL اجرا کرد؛ `auth.users` و `auth.uid()` نمونه بودند و آزمون، سرویس Supabase یا pgTAP اصلی را تأیید نمی‌کند.
- Build Vite در آخرین اجرا، chunk اصلی حدود 267 KiB و chunk نمودار Recharts حدود 429 KiB (فشرده به‌ترتیب حدود 86 و 119 KiB) تولید کرد.
- در اجرای فعلی محیط، مرورگر CUA به پورت Loopback محلی دسترسی نداشت؛ این محدودیت به معنی تأیید E2E یا Responsive نیست.

## تست‌های نیازمند حساب مالک

1. Supabase آزمایشی ایجاد و Migrationها و Seed را اعمال کنید.
2. کاربر مدیر را در Auth بسازید و UUID را به `admin_users` اضافه کنید.
3. تست Auth/RLS و Save/Conflict/Delete/Excel/Backup/Restore را با داده فرضی اجرا کنید.
4. Repository خصوصی GitHub را به Vercel وصل کنید، Preview/Production environment را تنظیم و Build/route را بررسی کنید.

راهنمای مرحله‌به‌مرحله در [DEPLOYMENT.md](DEPLOYMENT.md) است.
