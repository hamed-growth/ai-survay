# اجرای محلی و استقرار

## محلی

1. Python 3.14، Node.js 22 و Git نصب باشند.
2. `.env.example` را به `.env` کپی کنید. هیچ secretی را commit نکنید.
3. Supabase CLI: `supabase start` و سپس `supabase db reset` برای محیط آزمایشی محلی.
4. در PowerShell:

   ```powershell
   py -3.14 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn backend.app.main:app --reload --port 8000
   ```

5. در ترمینال دیگر:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

6. بازکردن `http://localhost:5173`؛ مسیر `/api` با proxy به Backend می‌رود. `/api/health` عمومی است؛ ورود و RLS برای Supabase واقعی به کلیدهای پروژه و مدیر مجاز نیاز دارد.

## Supabase

1. یک پروژه آزمایشی بسازید؛ داده واقعی کارکنان وارد نکنید.
2. نشانی پروژه و کلید publishable را در متغیرهای مربوط قرار دهید.
3. Migrationها را با Supabase CLI اجرا کنید.
4. حساب مدیر را در Authentication بسازید و UUID آن را با SQL Editor به `admin_users` اضافه کنید. ثبت‌نام عمومی در تنظیمات Auth غیرفعال بماند.
5. از SQL Editor یا CLI تست RLS را اجرا کنید؛ Endpoint بررسی Supabase باید فقط برای مدیر موفق شود.

## Vercel

1. مخزن را در GitHub خصوصی قرار دهید.
2. در Vercel پروژه را از مخزن وارد کنید؛ Root Directory ریشه مخزن بماند.
3. Runtime از `pyproject.toml` و `server.py` تنظیم می‌شود؛ Build Script فرانت‌اند را می‌سازد.
4. متغیرهای سرور را در Project Settings → Environment Variables وارد کنید. مقادیر `VITE_` برای Frontend عمومی هستند؛ کلید secret یا Service Role را هرگز `VITE_` نگذارید.
5. برای Preview آزمایشی `APP_ENV=preview` و `ENABLE_PHASE0_ROUTES=true` قابل استفاده است. در Production مسیر آزمایشی Excel عمداً بسته است.
6. Build log، `/api/health`، مسیر مستقیم React و دانلود Excel را بررسی کنید.

شرایط Vercel Hobby استفاده شخصی/غیرتجاری را محدود می‌کند و شرایط پردازش محتوای آن با داده کارکنان مناسب فرض نمی‌شود. برای داده واقعی ابتدا مجوز شرکت و میزبان مناسب را بررسی کنید. Supabase Free ممکن است به‌دلیل کم‌فعالیتی متوقف شود و دانلود پشتیبان ارائه نمی‌دهد.

## موارد نیازمند اقدام مالک

- ایجاد/انتخاب Supabase test project و حساب مدیر.
- واردکردن مقادیر واقعی `.env` محلی یا Environment Variables در Vercel.
- ساخت Repository خصوصی و اتصال GitHub به Vercel، اگر دسترسی OAuth/اکانت در ابزار فراهم نباشد.
- تصمیم شرکت درباره مجوز پردازش داده واقعی و نوع پلن میزبانی عملیاتی.
