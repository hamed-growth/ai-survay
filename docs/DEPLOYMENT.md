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
pip-audit
pytest -q
cd frontend
npm run lint
npm run typecheck
npm run build
npm audit --audit-level=high
npm run test:e2e
npm run test:e2e:mock
```

Playwright برای آزمون E2E ابتدا Vite Production Build می‌سازد و سپس wrapper محلی `tests/e2e_server.py` را اجرا می‌کند؛ wrapper همان `server:app` مورد استفاده Vercel را سرو می‌کند. متغیرهای Supabase خالی‌اند؛ داده واقعی یا ورود مدیر لازم نیست. آزمون‌های فعلی صفحه ورود، RTL، اندازه‌های 320/390/768 پیکسل، هدایت مسیر محافظت‌شده، مسیر مستقیم SPA، API سلامت و XLSX آزمایشی را پوشش می‌دهند. برای اجرا، Chrome نصب‌شده لازم است؛ در سیستم بدون Chrome، Chromium را با `npx playwright install chromium` نصب کنید. جریان کامل Wizard و داشبورد نیازمند Supabase آزمایشی و حساب مدیر است.

فرمان `npm run test:e2e:mock` فقط برای بازبینی UI است: از کلید و URL ساختگی استفاده می‌کند و همهٔ درخواست‌های Auth و API را در Playwright پاسخ می‌دهد. این آزمون کارکرد Supabase، RLS یا Backend را نمی‌سنجد و هیچ حساب/سرویس خارجی را لمس نمی‌کند.

برای بررسی بسته‌بندی یکپارچه مانند Build پروژه از ریشه اجرا کنید: `python build.py`.

برای اجرای emulator رسمی Functionهای Vercel بدون ساخت حساب یا لینک Project، CLI را نصب کنید و از ریشه مخزن بزنید:

```powershell
npm install --global vercel
vercel dev --local --listen 4174
```

در حالت `--local`، تنظیمات از `vercel.json` خوانده می‌شود و متغیرهای Vercel pull نمی‌شوند. مسیرهای `/api/health`، `/api/docs` و یک مسیر مستقیم React را روی همان port باز کنید. راهنمای Vercel این روش و ورودی FastAPI در `server.py` با متغیر `app` را مستند کرده است: [vercel dev محلی](https://vercel.com/docs/cli/dev)، [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi). اگر Windows هنگام ساخت cache با `EPERM` برای symbolic link متوقف شد، Function در آن اجرا نشده است؛ Preview میزبانی‌شده را پس از اتصال حساب اجرا کنید. در این مخزن برای رفع آن خطا Developer Mode یا مجوز Admin سیستم تغییر داده نشده است.

## 2. ساخت Supabase آزمایشی و مدیر

این مرحله به حساب و اقدام مستقیم مالک نیاز دارد. از داده فرضی استفاده کنید و تا پیش از تصمیم سازمان درباره میزبانی و مجوز پردازش، اطلاعات واقعی کارکنان وارد نکنید.

طبق مستندات فعلی Supabase در تاریخ 2026-12-08، پلن Free حداکثر دو پروژه فعال و 500 MB دیتابیس دارد، پس از حدود هفت روز کم‌فعالی ممکن است پروژه را متوقف کند و نسخهٔ خودکار دیتابیس را برای دانلود ارائه نمی‌دهد. JSON این برنامه پشتیبان دستی داده‌های دامنه و تنظیمات برنامه است؛ `auth.users` و allowlist مدیر در `admin_users` را شامل نمی‌شود. [محدودیت‌های پلن Free](https://supabase.com/pricing)، [توقف پروژه کم‌فعال](https://supabase.com/docs/guides/platform/free-project-pausing)، [راهنمای پشتیبان](https://supabase.com/docs/guides/platform/backups). این پلن را برای توسعه با داده فرضی در نظر بگیرید؛ پیش از استفاده واقعی، برای دیتابیس و حساب مدیر مسیر جداگانهٔ پشتیبان/بازیابی بسازید و آن را آزمایش کنید.

1. در داشبورد Supabase یک پروژه آزمایشی ایجاد کنید. هنگام انتخاب پلن، پلن پولی را فعال نکنید.
2. URL پروژه و Publishable Key را از بخش API/Keys بردارید. کلید `service_role` برای این برنامه لازم نیست و نباید در Frontend یا Git قرار گیرد.
3. در تنظیمات Auth ثبت‌نام عمومی را خاموش نگه دارید. از Authentication → Users حساب مدیر را به‌صورت دستی بسازید و UUID آن را یادداشت کنید.
4. در SQL Editor فایل `supabase/migrations/202612070001_phase0_admin_settings.sql` را اجرا کنید. این Migration برای اجرای مجدد امن است؛ Migration دوم را فقط پس از موفقیت اول اجرا کنید. اگر SQL Editor خطا داد، اسکریپت کامل را بی‌بررسی دوباره اجرا نکنید؛ ابتدا وضعیت را از روی خطا تشخیص دهید.
5. فایل `supabase/migrations/202612070002_domain_schema.sql` را اجرا کنید. اگر این Migration خطا داد، آن را کورکورانه دوباره اجرا نکنید؛ وضعیت دیتابیس را بررسی کنید.
6. فایل `supabase/seed.sql` را اجرا کنید تا فقط کاتالوگ‌های آزمایشی سرویس/پلن وارد شوند.
7. پس از ساخت مدیر، UUID همان مدیر را در SQL زیر جایگزین کنید و اجرا کنید:

   ```sql
   insert into public.admin_users (user_id)
   values ('UUID-مدیر-اینجا');
   ```

8. مقدارها را فقط در `.env` محلی قرار دهید:

   ```dotenv
   VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_URL=https://PROJECT_REF.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   APP_ENV=development
   ENABLE_PHASE0_ROUTES=true
   SUPABASE_HTTP_TIMEOUT_SECONDS=10
   ```

9. Backend و Frontend را دوباره راه‌اندازی کنید، وارد شوید و در صفحه تنظیمات «آزمون Auth و RLS» را اجرا کنید. موفقیت این بررسی فقط احراز مدیر و خواندن `app_settings` را ثابت می‌کند. در این مخزن، `tests/db/run_local_postgres.ps1`، Migrationها و 32 assertion SQL را روی PostgreSQL محلی اجرا کرده است؛ برای تأیید نهایی، همین Migrationها و تست‌ها را نیز در پروژه آزمایشی Supabase با CLI اجرا و ورود واقعی مدیر را بررسی کنید. آزمون میزبانی‌شده در این محیط انجام نشده است.

## 3. قرار دادن مخزن روی GitHub

مالک گزارش کرده مخزن را آماده و پروژه را به Vercel وصل کرده است؛ Build/Deploy نیز در Vercel کامل شده. وضعیت فعلی دسترسی مخزن و commitی که Deployment از آن ساخته شده، در این محیط دوباره بررسی نشده است. پیش از استفاده از داده واقعی، مطمئن شوید Repository در GitHub خصوصی است. این محیط اجازه نوشتن در `.git` ندارد، پس commit و Push را در PowerShell انجام دهید.

1. در PowerShell، از پوشه ریشه پروژه، تغییرات را مرور کنید. فایل `.env` در `.gitignore` است و در Git track نشده است:

   ```powershell
   git status --short
   git check-ignore .env
   git ls-files -- .env
   ```

   دستور آخر نباید `.env` چاپ کند.

2. پس از تأیید Private بودن مخزن، تغییرات محلی را commit و Push کنید. شاخه فعلی `main` و Remote `origin` از قبل تنظیم شده‌اند:

   ```powershell
   git add -A
   git commit -m "feat: prepare AI needs survey deployment"
   git push -u origin main
   ```
3. اگر GitHub درخواست مجوز ورود کرد، از روش امن Git Credential Manager یا مرورگر استفاده کنید. هیچ رمز، توکن یا کلیدی را در فایل، فرمان قابل ذخیره یا چت قرار ندهید.
4. پس از Push، زبانه Actions را باز کنید و نتیجه workflow مربوط به Lint، Type Check، Build و تست‌های Backend را ببینید.

## 4. اتصال Repository به Vercel

1. چون پروژهٔ Vercel قبلاً ساخته شده، در Settings → Git بررسی کنید Repository و شاخهٔ `main` درست انتخاب شده‌اند؛ پروژهٔ تکراری نسازید.
2. Root Directory را ریشه مخزن بگذارید. فایل `vercel.json`، `server.py` و `pyproject.toml` برای FastAPI آماده‌اند؛ `build.py` پیش از بسته‌بندی Backend، Frontend را می‌سازد. تنظیم static در `pyproject.toml` برابر `exclude = false` است تا در صورت ناموفق‌بودن جمع‌آوری CDN، فایل‌های UI در بسته Function باقی بمانند.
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
4. Build/Deploy را اجرا کنید. هیچ پلن پولی یا دورهٔ آزمایشی Pro را فعال نکنید. طبق مستندات Vercel در 2026-12-08، Hobby یک پلن رایگان برای پروژه‌های شخصی است، سقف Function در Fluid Compute برابر 300 ثانیه و سقف فراخوانی ماهانه یک میلیون است؛ فراتر از سقف‌های رایگان ممکن است سرویس تا بازهٔ بعدی متوقف شود. این پروژه با `vercel.json` مدت `server.py` را به 60 ثانیه محدود می‌کند. ریزآزمون محلی Excel حدود 11 ثانیه بود، اما زمان Function، تأخیر Supabase و cold start باید بعد از Preview واقعی سنجیده شود. پلن Hobby را برای استفاده تجاری سازمانی یا داده واقعی کارکنان به‌کار نبرید مگر شرایط جاری و مجوزهای سازمان چنین استفاده‌ای را صریحاً پوشش دهند. [پلن Vercel Hobby](https://vercel.com/docs/plans/hobby)، [حد مدت Function](https://vercel.com/docs/functions/configuring-functions/duration).
5. پس از انتشار، این بررسی‌ها را انجام دهید:
   - `https://YOUR_DOMAIN/api/health` فقط `{"status":"ok"}` برگرداند.
   - `https://YOUR_DOMAIN/api/docs` مستند FastAPI را باز کند.
   - مسیر مستقیم مانند `https://YOUR_DOMAIN/employees` به برنامه React و صفحه ورود برسد.
   - ورود مدیر، خواندن اطلاعات پایه، ساخت کارمند فرضی، ذخیره و ویرایش مصاحبه آزمایشی، داشبورد و خروجی Excel/JSON را بررسی کنید.
   - مسیر `/api/phase0/sample.xlsx` در Production باید 404 باشد.
6. Build logهای Vercel و GitHub Actions را بررسی کنید. در تغییر متغیر محیطی، Redeploy لازم است.

### اگر Build موفق بود ولی سایت خطای `FUNCTION_INVOCATION_FAILED` داد

در Deployment مشاهده‌شده در 2026-12-08، Build و انتشار کامل شد، اما Vercel هشدار داد `FastAPI static file collection failed. Static files will not be served from the CDN.` و مسیرهای صفحه اصلی و `/api/health` هر دو 500 دادند. برای جلوگیری از نبودن فایل‌های Frontend در زمان import برنامه، تنظیم `[tool.vercel.fastapi.static] exclude = false` در `pyproject.toml` نگه می‌دارد که `frontend/dist` داخل Function هم بسته‌بندی شود. Build محلی و مسیرهای `/`, `/employees`, `/api/health` پس از این اصلاح 200 گرفتند؛ اجرای Vercel پس از Push هنوز باید تأیید شود.

اگر Runtime خطا ادامه داشت، در داشبورد پروژه به **Logs** بروید و traceback را برای request IDهای خطا بررسی کنید. فقط متن خطا را برای عیب‌یابی بفرستید؛ مقدار Environment Variables، Publishable Key یا رمز را در تصویر/چت قرار ندهید. [راهنمای Vercel Function Logs](https://vercel.com/docs/functions/logs).

برای بررسی Build با CLI پس از ساخت/اتصال Project (بدون ایجاد Deploy):

```powershell
npm install --global vercel
vercel login
vercel link
vercel pull --environment preview
vercel build --environment preview
```

`vercel login` مرورگر را برای ورود مالک باز می‌کند. در `vercel link` همان Project واردشده از GitHub را انتخاب کنید؛ Project جدید نسازید مگر مالک آن را جداگانه بخواهد. `vercel pull` متغیرهای Preview را به فایل‌های محلی زیر `.vercel/` می‌گیرد؛ این فایل‌ها را در Git قرار ندهید. `vercel build` فقط خروجی محلی می‌سازد. Deploy یا Preview بیرونی فرمان جداگانه می‌خواهد و در این مرحله اجرا نشده است. مستند CLI: [Build locally](https://vercel.com/docs/cli/build), [Link project](https://vercel.com/docs/cli/link), [Pull settings](https://vercel.com/docs/cli/pull).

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

## تشخیص قطعی خطای استقرار — 2026-12-08

Runtime Logs مالک نشان داد import فایل server.py با `ModuleNotFoundError: No module named 'fastapi'` متوقف می‌شود. هشدار static علت تأییدشدهٔ این شکست نبود. وابستگی‌ها در requirements.txt وجود داشتند ولی در بخش project.dependencies فایل pyproject.toml تعریف نشده بودند. هر پنج وابستگی زمان اجرا اکنون در manifest پروژه هم تعریف شده‌اند. build.py پیش از ساخت Frontend، import این پنج بسته را بررسی می‌کند تا محیط فاقد وابستگی به‌اشتباه Build موفق اعلام نکند. تست تطابق دو manifest نیز اضافه شد؛ پنج تست پیکربندی موفق‌اند. این بررسی محلی، نصب و بسته‌بندی Vercel را اثبات نمی‌کند.

مالک باید این اصلاح را commit/push کند و Deployment تازه را بدون استفاده از Build Cache بسازد. سپس /api/health، صفحه اصلی و مسیر مستقیم /employees بررسی شوند. علت خطای فعلی مشخص است، اما موفقیت نسخه اصلاح‌شده در Vercel هنوز تأیید نشده است. Root Directory ریشه مخزن، Preset برابر FastAPI، Build Command برابر python build.py و Install/Output بدون Override بمانند. هیچ تغییر دیتابیس لازم نیست.


## اصلاحیه پاسخ‌های اختیاری — 2026-12-08

طبق درخواست جدید مالک، به‌جز نام کارمند (برای شناسایی رکورد)، انتخاب سرویس و همه جزئیات پرسشنامه اختیاری‌اند. ثبت نهایی با پاسخ‌های خالی مجاز است و completed به معنی پایان ثبت مدیر است، نه پاسخ‌داشتن همه سؤال‌ها. پاسخ خالی null می‌ماند؛ با عدم استفاده یا عدم نیاز برابر نیست. سؤال کاربرد اکنون «برای چه کاری استفاده می‌کند؟» و پیشنهاد کار دیگر «برای چه کار دیگری می‌تواند مفید باشد؟» است؛ تفکیک داده‌های فعلی و پیشنهادی برای حفظ پاسخ‌های قبلی و گزارش‌ها باقی است. مراحل پاسخ‌نداده با «اختیاری / بدون پاسخ» مشخص می‌شوند. قیود تعلق قابلیت/اشتراک به سرویس، امنیت و کنترل نسخه همچنان برقرارند.

Migration افزایشی `supabase/migrations/202612080001_optional_interview_answers.sql` باید پس از Migrationهای قبلی در Supabase SQL Editor اجرا شود؛ حذف جدول یا بازاجرای schema اولیه لازم نیست. این فایل فقط تابع اعتبارسنجی ثبت نهایی را جایگزین می‌کند و رکوردهای قبلی را تغییر نمی‌دهد. سپس کد جدید Push/Deploy شود. اعمال روی Supabase/Vercel هنوز انجام نشده است.

تست محلی: Build و TypeScript موفق؛ Ruff و ESLint موفق؛ Python برابر 48 passed و 1 skipped؛ Migration جدید و 35 assertion SQL روی PostgreSQL موقت موفق، شامل ثبت نهایی فقط با نام، سرویس بدون جزئیات و استفاده/نیاز بدون قابلیت/کاربرد/اشتراک. pgTAP نصب نبود و assertion compatibility استفاده شد. پاسخ‌های فاقد usage در داشبورد و Excel به عنوان کاربر یا عدم استفاده قطعی طبقه‌بندی نمی‌شوند.
