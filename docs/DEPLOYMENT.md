# اجرای محلی، Supabase، GitHub و Vercel

## 1. اجرای محلی بدون سرویس خارجی

پیش‌نیازها: Git، Node.js 22، npm و Python 3.14 (برای همسانی با Runtime هدف). توسعه محلی این پروژه به‌صورت مستقل از سرویس پولی انجام شده است.

در PowerShell از ریشه مخزن:

```powershell
Copy-Item .env.example .env
```

در فایل `.env` مقادیر Supabase را تا زمان ساخت پروژه خالی کنید تا برنامه به‌اشتباه به URL نمونه وصل نشود. برای اجرای محلی `APP_ENV=development` و `ENABLE_PHASE0_ROUTES=true` بماند. سپس:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
uvicorn backend.app.main:app --reload --port 8000
```

در پنجره PowerShell دوم:

```powershell
cd frontend
npm ci
npm run dev
```

برای اجرای Migrationها، Seed و تست‌های SQL روی یک PostgreSQL محلیِ موقت (بدون اتصال به Supabase)، PostgreSQL را نصب کنید و از ریشه مخزن اجرا کنید:

```powershell
.\tests\db\run_local_postgres.ps1
```

این اسکریپت فقط کلاستر آزمایشی خودش را در پوشه موقت می‌سازد و پس از پایان متوقف و پاک می‌کند؛ به دیتابیس PostgreSQL موجود یا پروژه Supabase شما وصل نمی‌شود. اگر افزونه pgTAP نصب نباشد از assertion shim موجود در `tests/db/pgtap_compat.sql` استفاده می‌کند. این آزمون، احراز هویت یا اجرای Migration روی Supabase میزبانی‌شده را تأیید نمی‌کند.

برنامه روی `http://localhost:5173` است. FastAPI روی پورت 8000 اجرا می‌شود و Vite مسیر `/api` را به آن می‌فرستد. `/api/health` عمومی است. صفحات مدیریتی تا زمان اتصال Supabase و ایجاد مدیر قابل ورود نیستند. `/phase0/routing-check` مسیر SPA را نشان می‌دهد و `/api/phase0/sample.xlsx` فقط فایل فرضی تولید می‌کند.

اجرای تست‌های محلی:

```powershell
ruff check backend tests
pytest -q
cd frontend
npm run lint
npm run typecheck
npm run build
```

برای بررسی بسته‌بندی یکپارچه مانند Build پروژه از ریشه اجرا کنید: `python build.py`.

## 2. ساخت Supabase آزمایشی و مدیر

این مرحله به حساب و اقدام مستقیم مالک نیاز دارد. از داده فرضی استفاده کنید و تا پیش از تصمیم سازمان درباره میزبانی و مجوز پردازش، اطلاعات واقعی کارکنان وارد نکنید.

1. در داشبورد Supabase یک پروژه آزمایشی ایجاد کنید. هنگام انتخاب پلن، پلن پولی را فعال نکنید.
2. URL پروژه و Publishable Key را از بخش API/Keys بردارید. کلید `service_role` برای این برنامه لازم نیست و نباید در Frontend یا Git قرار گیرد.
3. در تنظیمات Auth ثبت‌نام عمومی را خاموش نگه دارید. از Authentication → Users حساب مدیر را به‌صورت دستی بسازید و UUID آن را یادداشت کنید.
4. در SQL Editor فایل‌های `supabase/migrations/202612070001_phase0_admin_settings.sql` و سپس `supabase/migrations/202612070002_domain_schema.sql` را به‌ترتیب اجرا کنید.
5. فایل `supabase/seed.sql` را اجرا کنید تا فقط کاتالوگ‌های آزمایشی سرویس/پلن وارد شوند.
6. پس از ساخت مدیر، UUID همان مدیر را در SQL زیر جایگزین کنید و اجرا کنید:

   ```sql
   insert into public.admin_users (user_id)
   values ('UUID-مدیر-اینجا');
   ```

7. مقدارها را فقط در `.env` محلی قرار دهید:

   ```dotenv
   VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_URL=https://PROJECT_REF.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   APP_ENV=development
   ENABLE_PHASE0_ROUTES=true
   SUPABASE_HTTP_TIMEOUT_SECONDS=10
   ```

8. Backend و Frontend را دوباره راه‌اندازی کنید، وارد شوید و در صفحه تنظیمات «آزمون Auth و RLS» را اجرا کنید. موفقیت این بررسی فقط احراز مدیر و خواندن `app_settings` را ثابت می‌کند. در این مخزن، `tests/db/run_local_postgres.ps1`، Migrationها و 32 assertion SQL را روی PostgreSQL محلی اجرا کرده است؛ برای تأیید نهایی، همین Migrationها و تست‌ها را نیز در پروژه آزمایشی Supabase با CLI اجرا و ورود واقعی مدیر را بررسی کنید. آزمون میزبانی‌شده در این محیط انجام نشده است.

## 3. قرار دادن مخزن روی GitHub

مخزن محلی آماده است، اما Remote GitHub هنوز وجود ندارد. این کار نیازمند حساب/ورود مالک است:

1. در GitHub یک Repository **Private** بسازید؛ گزینه Initialize with README را انتخاب نکنید چون پروژه محلی از قبل Git دارد.
2. از ریشه پروژه، نشانی Repository خود را جایگزین کنید:

   ```powershell
   git remote add origin https://github.com/USERNAME/REPOSITORY.git
   git branch -M main
   git push -u origin main
   ```

3. اگر GitHub درخواست مجوز ورود کرد، خودتان از روش امن Git Credential Manager یا مرورگر استفاده کنید. هیچ رمز، توکن یا کلید را در فایل، فرمان قابل ذخیره یا چت قرار ندهید.
4. پس از Push، زبانه Actions را باز کنید و نتیجه workflow مربوط به Lint، Type Check، Build و تست‌های Backend را ببینید.

## 4. اتصال Repository به Vercel

1. در داشبورد Vercel گزینه افزودن پروژه از GitHub را انتخاب و Repository خصوصی همین پروژه را وصل کنید. اگر GitHub در دسترس نبود، ابتدا مرحله قبل را کامل کنید.
2. Root Directory را ریشه مخزن بگذارید. فایل `vercel.json`، `server.py` و `pyproject.toml` برای FastAPI آماده‌اند؛ `build.py` پیش از بسته‌بندی Backend، Frontend را می‌سازد.
3. در Settings → Environment Variables این مقدارها را اضافه کنید:

   | نام | محیط | مقدار |
   |---|---|---|
   | `VITE_SUPABASE_URL` | Build/Preview/Production | URL پروژه آزمایشی |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Build/Preview/Production | Publishable Key |
   | `SUPABASE_URL` | Function/Preview/Production | همان URL پروژه |
   | `SUPABASE_PUBLISHABLE_KEY` | Function/Preview/Production | همان Publishable Key |
   | `APP_ENV` | Production | `production` |
   | `ENABLE_PHASE0_ROUTES` | Production | `false` |
   | `SUPABASE_HTTP_TIMEOUT_SECONDS` | Function | `10` |

   `VITE_API_BASE_URL` را در Vercel تنظیم نکنید؛ API و UI هم‌مبدأ هستند. Publishable Key عمومی است، اما هیچ کلید `service_role` یا راز دیگری را با پیشوند `VITE_` وارد نکنید. برای Preview فقط Supabase آزمایشی را وصل کنید.
4. Build/Deploy را اجرا کنید. این راهنما پلن پولی را فعال نمی‌کند؛ محدودیت‌های پلن انتخاب‌شده را رعایت کنید. طبق مستندات Vercel، پلن Hobby برای استفاده شخصی و غیرتجاری تعریف شده است؛ بنابراین برای استفاده واقعی سازمانی، شرایط جاری میزبان و مجوزهای سازمان را جداگانه بررسی کنید: [Vercel Hobby](https://vercel.com/docs/plans/hobby).
5. پس از انتشار، این بررسی‌ها را انجام دهید:
   - `https://YOUR_DOMAIN/api/health` فقط `{"status":"ok"}` برگرداند.
   - `https://YOUR_DOMAIN/api/docs` مستند FastAPI را باز کند.
   - مسیر مستقیم مانند `https://YOUR_DOMAIN/employees` به برنامه React و صفحه ورود برسد.
   - ورود مدیر، خواندن اطلاعات پایه، ساخت کارمند فرضی، ذخیره و ویرایش مصاحبه آزمایشی، داشبورد و خروجی Excel/JSON را بررسی کنید.
   - مسیر `/api/phase0/sample.xlsx` در Production باید 404 باشد.
6. Build logهای Vercel و GitHub Actions را بررسی کنید. در تغییر متغیر محیطی، Redeploy لازم است.

## 5. Backup و Restore

Excel خروجی اصلی گزارش است و تولید آن داده را تغییر نمی‌دهد. JSON از صفحه «Excel و پشتیبان» دانلود می‌شود و شامل نسخه Schema و زمان تهیه است. Restore، پس از انتخاب فایل، اعتبارسنجی سمت سرور و واردکردن دقیق `RESTORE`، **تمام داده‌های دامنه و تنظیمات برنامه را جایگزین** می‌کند؛ ادغام جزئی ندارد. `admin_users` در فایل نیست و تغییر نمی‌کند. پیش از Restore، Backup فعلی را دریافت کنید. حجم خام فایل حداکثر ۲۰ MiB و درخواست فشرده حداکثر ۴ MiB است.

## 6. حذف دستی پروژه در آینده

برنامه هیچ حذف یا انقضای خودکاری ندارد. مالک می‌تواند در زمان دلخواه و پس از گرفتن پشتیبان، پروژه را از بخش تنظیمات Supabase، پروژه را از Vercel، و Repository را از GitHub به‌صورت دستی حذف کند. حذف کامل از UI برنامه ارائه نمی‌شود. حذف Repository یا پروژه خارجی قابل برگشت نیست؛ عملیات را فقط از حساب مالک و طبق تأییدهای همان سرویس انجام دهید.

## مواردی که هنوز مالک باید انجام دهد

- ساخت یا انتخاب Supabase آزمایشی و مدیر allowlisted.
- افزودن Environment Variables واقعی، بدون ارسال secret در چت.
- ساخت GitHub Private Repository، Push commitها و اتصال به Vercel.
- اجرای Deploy و آزمون‌های زنده فوق.
- تصمیم سازمانی درباره استفاده واقعی از اطلاعات کارکنان، قرارداد میزبانی، دسترسی‌ها و سیاست Backup.
