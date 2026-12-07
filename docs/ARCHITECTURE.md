# معماری

## ساختار

- `frontend/`: React، TypeScript، Vite، Tailwind CSS v4، Supabase JS Auth، Recharts، Lucide و Vazirmatn محلی.
- `backend/`: FastAPI، Pydantic، HTTPX، منطق گزارش، Excel و Backup/Restore.
- `supabase/`: Migrationهای PostgreSQL، Seed و تست‌های RLS.
- `docs/`: نیازمندی‌ها، معماری، برنامه، پیشرفت، تصمیم‌ها، DB، API، تست و استقرار.

## انتشار

Vercel یک FastAPI Function را اجرا می‌کند و Vite در زمان Build داخل `frontend/dist` تولید می‌شود. FastAPI `app.frontend()` برای مسیرهای فرانت‌اند استفاده می‌کند؛ فایل‌های ایستا روی CDN و API در مسیر `/api` می‌ماند. نسخه Python روی 3.14 تثبیت شده است؛ Vercel فعلاً 3.12 تا 3.14 را مستند کرده است.

## احراز هویت و RLS

Frontend نشست Supabase Auth را می‌گیرد و access token را برای FastAPI می‌فرستد. Backend از Auth endpoint اعتبار نشست را می‌پرسد و `admin_users` را با همان JWT از PostgREST می‌خواند. درخواست‌های داده به Supabase با JWT کاربر انجام می‌شوند. `service_role` در مرورگر یا مسیر عادی Runtime استفاده نمی‌شود.

## Phase 0

شامل صفحه وضعیت React، `/api/health` عمومی و فاقد داده حساس، آزمون ورود مدیر، خواندن `app_settings` با RLS، و دانلود فایل Excel کاملاً فرضی است. مسیر Excel Phase 0 در محیط production غیرفعال است.
