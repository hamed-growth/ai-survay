# گزارش تست

## سیاست گزارش

فقط تستی که واقعاً اجرا شده در بخش نتایج با وضعیت Pass/Fail ثبت می‌شود. تست ادغام زنده که نیاز به اطلاعات Supabase دارد در نبود آن‌ها Skip/Pending گزارش می‌شود و به‌عنوان موفقیت واقعی حساب نمی‌شود.

## Phase 0 — اجرای محلی اولیه

- Frontend dependency install: PASS؛ رجیستری رسمی npm، lockfile ایجاد شد.
- TypeScript typecheck: PASS.
- ESLint: PASS با ESLint 10.
- Vite production build: PASS.
- Python build.py (Frontend+Vite bundle برای FastAPI): PASS.
- FastAPI/API/Excel/SPA unit tests: PASS، آخرین نتیجه قبل از mockهای جدید 5 passed و 1 skipped.
- Ruff: PASS.
- تست زنده Supabase: SKIPPED؛ توکن مدیر و پروژه متصل فراهم نشده است.
- اجرای Supabase Migration و pgTAP: PENDING؛ Supabase CLI/Docker/اطلاعات پروژه در محیط موجود نیست.
- استقرار Vercel واقعی: PENDING؛ ورود به حساب Vercel در محیط موجود نیست.
