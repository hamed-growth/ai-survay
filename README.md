# سامانه نیازسنجی هوش مصنوعی کارکنان

سامانه فارسی برای ثبت مصاحبه‌های نیازسنجی هوش مصنوعی، مدیریت اطلاعات پایه، تحلیل درخواست‌های اشتراک و دریافت خروجی‌های Excel و JSON.

وضعیت توسعه و معیارهای پذیرش در [docs/PROGRESS.md](docs/PROGRESS.md) ثبت می‌شوند. راه‌اندازی محلی در [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) و معماری در [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) آمده است.

## پیش‌نیازها

- Node.js 22 یا نسخه سازگار با Vite
- Python 3.14 برای همسانی با Runtime فعلی Vercel
- npm و Git
- برای اتصال واقعی: یک پروژه Supabase آزمایشی و شناسه مدیر مجاز

## راه‌اندازی سریع

1. فایل `.env.example` را به `.env` کپی کنید و مقادیر Supabase را وارد کنید. کلید سرور را در متغیرهای `VITE_` قرار ندهید.
2. وابستگی‌های Python را نصب و API را اجرا کنید:

   ```powershell
   py -3.14 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn backend.app.main:app --reload --port 8000
   ```

3. وابستگی‌های Frontend را نصب و اجرا کنید:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

4. برنامه روی `http://localhost:5173` و مستندات API محلی روی `http://localhost:8000/api/docs` در دسترس خواهند بود.

جزئیات اجرای محلی، ساخت مدیر Supabase، اعمال Migrationها، انتشار به GitHub/Vercel و حذف دستی پروژه در [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) است. وضعیت واقعی تست‌ها در [docs/TEST_REPORT.md](docs/TEST_REPORT.md) و درصد وزنی فازها در [docs/PROGRESS.md](docs/PROGRESS.md) نگهداری می‌شوند. انتشار عملیاتی با داده واقعی نیازمند بررسی شرایط میزبان توسط شرکت است.

## دسترسی به صفحات

- داشبورد و گزارش‌ها: `/` و `/reports`
- کارکنان و مصاحبه‌ها: `/employees`
- مصاحبه جدید: `/employees/new`
- اطلاعات پایه: `/master-data`
- Excel و پشتیبان JSON: `/data`
- تنظیمات برنامه و آزمون اتصال: `/settings`

تمام صفحات مدیریتی نیازمند مدیر مجاز Supabase هستند. ثبت‌نام عمومی برای کارکنان وجود ندارد.
