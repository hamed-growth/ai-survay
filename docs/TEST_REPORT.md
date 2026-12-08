# گزارش تست

## اجرای نهایی محلی — 2026-12-08

| بررسی | نتیجه واقعی | جزئیات |
|---|---|---|
| Frontend ESLint | PASS | `npm run lint` بدون خطا |
| TypeScript | PASS | `npm run typecheck` بدون خطا |
| Vite Production Build | PASS | `npm run build` پس از یکپارچه‌کردن انتخابگرهای جستجو با موفقیت اجرا شد؛ Vite 2,262 ماژول را تبدیل کرد. |
| Backend Unit/API/Excel/Analytics/SQL | PASS | اجرای قبلی: 45 passed, 1 skipped. پس از اصلاح UX Wizard، اجرای تازه `.venv\Scripts\python.exe -m pytest -q`: 46 passed, 1 skipped؛ تست جدید موازی‌بودن هفت درخواست داده مرجع را تأیید کرد. |
| ثبات بارگذاری Wizard | PASS | E2E ساختگی روی Build واقعی: ورود به Wizard حالت مشخصات فردی را نشان داد و فقط یک درخواست `/api/reference` ثبت شد؛ توکن تازه دیگر dependency بارگذاری فرم نیست. |
| دریافت داده مرجع | PASS | تست API، اجرای هم‌زمان هر هفت query را سنجید و کلیدهای پاسخ و جدول `ai_services` را بررسی کرد. |
| Wizard، ذخیره دسته‌ای و انتخابگرها | PASS | آخرین `npm run test:e2e:mock`: 10 از 10 تست در 53.7 ثانیه؛ تست تغییر نام بدون درخواست نوشتن، همگام‌سازی صریح دسته‌ای، انتخاب جستجویی واحد/عنوان/دسته‌بندی/اشتراک/کارمند و مسیرهای CRUD و تعارض دستگاه را بررسی کرد. |
| گزینه‌های منوی اشتراک دیده می‌شوند | PASS | پس از رفع `overflow: hidden` کارت، E2E هدفمند برای انتخاب نوع اشتراک از `elementFromPoint` در مرکز گزینه تأیید کرد که گزینه واقعاً روی صفحه paint شده و زیر کارت پنهان نیست؛ 1 تست موفق، Production build موفق. |
| Frontend lint/type/build پس از اصلاح | PASS | `npm run lint` بدون خطا، `npm run typecheck` موفق و `npm run build` موفق؛ از داده واقعی کارمند در این آزمون‌ها استفاده نشد. |
| Ruff | PASS | `.venv\Scripts\ruff.exe check backend tests`: All checks passed |
| ممیزی وابستگی npm | PASS | `npm audit --audit-level=high`: صفر آسیب‌پذیری گزارش‌شده |
| ممیزی وابستگی Python | PASS | `.venv\Scripts\pip-audit.exe`: No known vulnerabilities found |
| تنظیم CI و audit | PASS (محلی) | YAML workflow با PyYAML parse شد؛ تست پیکربندی وجود auditهای npm/Python و step `python build.py` را تأیید می‌کند؛ GitHub Actions زنده اجرا نشده است |
| SQL parse | PASS | تست `pglast` همه Migrationها، Seed و تست‌های pgTAP را از نظر syntax پارس کرد؛ این اجرای SQL نیست |
| API auth smoke | PASS | `/api/health` برابر 200؛ داشبورد بدون Bearer برابر 401 |
| SPA deep route | PASS | درخواست HTTP به `/phase0/routing-check` با `Accept: text/html` برابر 200 و `index.html` داشت |
| Excel نمونه Phase 0 | PASS | درخواست HTTP واقعی به Uvicorn: 200، نوع MIME صحیح، امضای ZIP/XLSX برابر `504b`، 5,400 بایت؛ نام فایل شامل زمان تولید |
| تنظیمات Supabase در `.env` | PASS | چهار متغیر فرانت‌اند/بک‌اند موجود و URL و Publishable key در دو بخش یکسان‌اند؛ مقادیر کلید در گزارش ذخیره نمی‌شوند و `.env` توسط Git نادیده گرفته می‌شود. |
| سرور محلی پس از اتصال | PASS | Health API، صفحه اصلی و SPA route مستقیم هرکدام HTTP 200 دادند. |
| اعتبار ساختاری Excel نمونه | PASS | HTTP 200، MIME XLSX صحیح، ZIP بدون خرابی، و وجود workbook/content types؛ 5,400 بایت در حافظه بررسی شد. |
| Build یکپارچه Backend + Frontend | PASS | `python build.py` موفق و `frontend/dist` ساخته شد |
| صفحه‌بندی بیش از max_rows | PASS | تست API با 1,001 کارمند فرضی، دریافت صفحه 1,001 و count برابر 1,001 را تأیید کرد |
| Excel امن و ۸ Sheet | PASS | تست نام/ترتیب ۸ Sheet، RTL، شناسه کارمند، Formula Injection، زمان تهیه و حفظ کارمند بدون پاسخ را بررسی کرد |
| Backup validation/gzip | PASS | پذیرش بدنه فشرده، رد بدنه بزرگ/zip bomb و روابط نامعتبر در تست Backend تأیید شد |
| Migration و Seed روی PostgreSQL محلی | PASS | PostgreSQL 18 موقت؛ دو Migration و Seed اجرا شدند؛ شمار Seed برابر 35 سرویس، 41 قابلیت، 35 پلن و 29 URL لوگوی محلی بود؛ اجرای دوبارهٔ Seed نشانی سفارشی مدیر را حفظ کرد |
| اجرای مجدد Migration پایه | PASS | `202612070001_phase0_admin_settings.sql` دوبار پیاپی روی PostgreSQL خالی اجرا شد؛ Policyها و Trigger بدون خطای duplicate بازسازی شدند. |
| تطبیق لوگوهای محلی با Seed و XML | PASS | آزمون Python تطابق 29 URL هم‌مبدأ با 29 SVG و قابل‌تجزیه بودن هر SVG را بررسی کرد؛ Build تعداد 29 فایل را در `frontend/dist/logos` کپی کرد |
| RLS، قیود، RPC و Restore دیتابیس محلی | PASS | 32 assertion از چهار فایل SQL روی PostgreSQL اجرا شد؛ RLS با نقش‌های واقعی PostgreSQL، RPC ذخیره/تعارض و Restore کامل round-trip بررسی شدند. چون pgTAP نصب نبود از `tests/db/pgtap_compat.sql` استفاده شد. |
| دسترسی به Supabase Auth | PASS (محدود) | GET به `/auth/v1/settings` با Publishable key برابر 200؛ فقط دسترسی endpoint را ثابت می‌کند، نه ورود مدیر. |
| دسترسی ناشناس به کاتالوگ | PASS | GET به `ai_services` بدون نشست کاربر با Publishable key برابر 401؛ درخواست ناشناس رد شد. خواندن فهرست سرویس‌ها با نشست مدیر در آزمون مرورگر جداگانه موفق بود. |
| فهرست سرویس‌ها با نشست مدیر | PASS (مشاهدهٔ مرورگر) | پس از ورود واقعی، Wizard فهرست سرویس‌ها را از Supabase نمایش داد؛ هیچ کارمند یا پاسخ مصاحبه‌ای ایجاد/ویرایش نشد. |
| Migration و Seed روی Supabase واقعی | PASS (گزارش مالک) | مدیر در SQL Editor نتیجهٔ موفق برای Migrationها و Seed گزارش کرد؛ اجرای pgTAP اصلی و بررسی داده/عملیات احراز‌شده انجام نشده است. |
| ورود مدیر و Auth/RLS احراز‌شده | PASS (مالک اجرا کرد) | مدیر در برنامه وارد شد؛ پاسخ رابط تأیید کرد دسترسی مدیر، allowlist و خواندن `app_settings` با RLS موفق بود. رمز دریافت یا ثبت نشد. |
| Responsive دستی صفحه ورود | PASS (محدود) | مرورگر واقعی در 320×720، 390×844 و 768×1024؛ `dir=rtl`، نبود overflow افقی و پنل مرکزی تبلت؛ صفحه ورود با نبود تنظیم Supabase غیرفعال ماند |
| Responsive Wizard در مرورگر | PASS (ساختگی) | Playwright در عرض 390px نبود overflow افقی یا هم‌پوشانی نوار اقدام با کارت فرم را تأیید کرد؛ منوی RTL باز و بسته شد، هنگام بازشدن visible بود و پس از بستن hidden و غیرقابل تعامل شد. API و Auth در این تست ساختگی بودند. |
| مسیر محافظت‌شده Frontend | PASS | بازکردن مستقیم `/employees` بدون نشست به `/login` هدایت شد؛ عنوان فارسی درست و خطای Console/Warn ثبت نشد |
| Playwright E2E روی Build تولیدی | PASS | `npm run test:e2e`: هشت تست موفق؛ Vite Production Build از نو ساخته شد و از طریق `server:app` (همان entrypoint Vercel) سرو شد؛ ورود امن، RTL، سه viewport، هدایت مسیر، مسیر مستقیم SPA/API، Excel نمونه و favicon بررسی شدند. |
| Playwright UI با Auth/API ساختگی | PASS (شبیه‌سازی‌شده) | `npm run test:e2e:mock`: 10 جریان مرورگر موفق؛ تغییر پوسته روشن/تاریک و ماندگاری پس از reload، مرور شش صفحهٔ مدیریتی در 320/390/768/1280 پیکسل، KPIهای خرید/تأمین و مخرج درصد، هشدار قیمت نامعلوم و فیلتر گزارش، Wizard/CRUD، افزودن درجا برای واحد/عنوان/سرویس/قابلیت/کاربرد، جستجوی Searchable Select، انتخاب قابلیت برای استفاده فعلی و نیاز آینده، ویرایش مصاحبه تکمیل‌شده، صف و تعارض چنددستگاهی، چرخه سرویس، پاسخ‌های تاریخی گزینه‌های غیرفعال، دانلود Excel/JSON و Restore اعتبارسنجی/تأییدشده. درخواست‌های Supabase و API محلی intercept شدند؛ این تست، Auth/RLS یا API واقعی را اثبات نمی‌کند. |
| E2E واقعی Auth و CRUD با Supabase | PARTIAL | ورود مدیر و خواندن تنظیمات واقعی با RLS موفق است. یک مصاحبهٔ ذخیره‌شده با منشأ نامشخص در نشست دیده شد؛ پیش از هر mutation یا تحلیل زنده متوقف شدم. CRUD با داده فرضی پس از تأیید مالک درباره ساختگی‌بودن داده‌های موجود اجرا می‌شود. |
| Vercel CLI local Build | BLOCKED | CLI 68.7.0 اجرا شد؛ `vercel build --debug` پس از تنظیم Global Config محلی با `project_settings_required` خارج شد. برای دریافت تنظیمات باید مالک `vercel link` و `vercel pull` کند؛ `.vercel/output` ساخته نشد. |
| Vercel CLI `dev --local` | BLOCKED (Windows) | CLI 68.7.0 و حالت محلی بدون اتصال حساب اجرا شدند؛ پیش از شروع Function، ساخت cache به‌علت `EPERM` در ایجاد symbolic link متوقف شد. این اجرا routing روی Runtime Vercel را تأیید نکرد. مستند رسمی می‌گوید `--local` برای اجرای بدون Project link است و FastAPI در `server.py` با `app` ورودی معتبر است: [vercel dev](https://vercel.com/docs/cli/dev)، [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi). |
| Vercel Production Build/Deploy | PARTIAL / RUNTIME FAIL | طبق Build log ارسالی مالک، Vite build و `Build Completed` و `Deployment completed` موفق‌اند، اما هشدار `FastAPI static file collection failed. Static files will not be served from the CDN.` ثبت شده. در بازبینی مرورگر، `/` و `/api/health` هر دو `500 FUNCTION_INVOCATION_FAILED` دادند؛ Runtime traceback هنوز در دسترس نیست. شناسه‌ها: `fra1::mkfql-1796712122993-0951ac2a90d2` و `fra1::kd59x-1796712132672-535bdefe26d3`. |
| اصلاح بسته‌بندی Vercel | PASS محلی / منتظر Deploy | `[tool.vercel.fastapi.static].exclude` از `true` به `false` تغییر کرد تا اگر جمع‌آوری CDN شکست خورد، `frontend/dist` داخل Function بماند. `python build.py` موفق شد و TestClient برای `/`, `/employees`, `/api/health` سه پاسخ 200 گرفت. این اصلاح هنوز push و روی Vercel تأیید نشده است. |
| GitHub Actions | NOT VERIFIED | workflow شامل Lint، Type Check، Build، تست Backend و ممیزی npm/Python است؛ اجرای آن روی Remote در این محیط تأیید نشده است. |
| ریزآزمون تحلیل و Excel مصنوعی | PASS (محدود) | `tests/performance/benchmark_analytics.py`: ۵٬۰۰۰ کارمند، ۵٬۰۰۰ مصاحبه و ۱۰٬۰۰۰ پاسخ سرویس؛ تحلیل در ۷ اجرا median=53.55 ms و P95=75.37 ms داشت؛ سه Excel کامل median=10.99 s و P95=11.34 s با حجم 1,074,184 bytes تولید کردند. فقط پردازش درون‌پردازه سنجیده شد. |
| API/load و cold start | NOT RUN | تست بار HTTP، تأخیر Supabase، رفتار Function روی Vercel و زمان cold start در دسترس نبود؛ ریزآزمون محلی نماینده آن‌ها نیست. |

## تصویر رابط کاربری

![صفحه ورود فارسی و راست‌چین در خروجی Production، بدون تنظیمات Supabase](screenshots/phase0-login.png)

![Wizard فارسی در viewport موبایل 390px با پاسخ‌های ساختگی](screenshots/phase3-wizard-mobile.png)

## بازاجرای این نوبت

- `npm run lint`: موفق، ESLint بدون خطا.
- `npm run typecheck` از طریق اسکریپت Build: موفق.
- `npm run build`: موفق؛ TypeScript و Vite Build، 2,261 ماژول تبدیل شدند.
- `.venv\Scripts\ruff.exe check backend tests`: موفق، All checks passed.
- `.venv\Scripts\python.exe -m pytest -q`: بازاجرای تازه، 45 passed و 1 skipped در 2.56 ثانیه.
- `.venv\Scripts\python.exe tests\performance\benchmark_analytics.py`: موفق؛ ۵٬۰۰۰ کارمند/مصاحبه و ۱۰٬۰۰۰ پاسخ سرویس؛ analytics median=53.55 ms/P95=75.37 ms؛ Excel median=10.99 s/P95=11.34 s، حجم XLSX برابر 1,074,184 bytes.
- `npm run test:e2e`: بازاجرای تازه، 8 passed در 18.6 ثانیه با Chrome نصب‌شده؛ خروجی Production از طریق `server:app` و wrapper محلی اجرا شد. اجرای نخست در Sandbox به‌علت منع bind روی Loopback با WinError 10013 راه نیفتاد؛ پس از مجازشدن دسترسی Loopback، همان آزمون موفق شد. هیچ اتصال Supabase یا داده واقعی استفاده نشد.
- `npm run test:e2e:mock`: بازاجرای تازه، 10 passed در 56.2 ثانیه. Auth/API ساختگی بودند. پوسته روشن/تاریک، ماندگاری پس از reload، منوی موبایل و نبود سرریز افقی هر شش صفحه مدیریتی در 320، 390، 768 و 1280 پیکسل تأیید شد. هیچ اتصال Supabase یا داده واقعی انجام نشد.
- `tests/unit/test_employee_crud_api.py` و `tests/unit/test_master_data_api.py`: مجموعاً 8 تست موفق؛ RPC اتمی، payer/future need، تعارض نسخه، حفاظت حذف، اعتبارسنجی فیلدها و soft-deactivation/reactivation اطلاعات پایه.
- `.venv\Scripts\python.exe build.py`: موفق؛ خروجی یکپارچهٔ Frontend برای ساختار Vercel ساخته شد؛ 29 SVG در `frontend/dist/logos` حاضر بودند. این اجرای Vercel CLI یا Deploy زنده نیست.
- `.venv\Scripts\python.exe build.py`: بازاجرای تازه موفق؛ Vite تعداد 2,261 ماژول را در 10.99 ثانیه ساخت و 29 لوگوی SVG را در `frontend/dist/logos` قرار داد. Python محلی 3.15 است؛ اجرای همان step روی Python 3.14 فقط پس از GitHub Push قابل تأیید خواهد بود.
- `tests/unit/test_project_config.py`: چهار تست موفق در 0.07 ثانیه؛ یکی بررسی می‌کند که CI اسکریپت build اعلام‌شده در `pyproject.toml` را اجرا کند. YAML workflow با PyYAML نیز parse و وجود step را تأیید کرد.
- در تازه‌ترین بازاجرای تکمیلی، `.venv\Scripts\python.exe -m pytest -q` برابر 45 passed و 1 skipped در 2.56 ثانیه و Ruff موفق بود؛ `npm run lint`، `npm run typecheck` و Build یکپارچهٔ Frontend موفق شدند. Migration/Seed روی PostgreSQL موقت اجرا و 32/32 assertion پاس شد؛ Migration پایه در همان کلاستر دوبار اجرا شد و بدون خطا گذشت؛ pgTAP نصب نبود و assertion compatibility استفاده شد. Seed شامل 35 سرویس، 41 قابلیت، 35 پلن و 29 لوگوی محلی بود و کلاستر پس از تست متوقف شد. دو مجموعه Playwright نیز پس از فراهم‌شدن دسترسی Loopback به‌ترتیب 8/8 smoke و 10/10 UI ساختگی را پاس کردند. `npm audit --audit-level=high` و `.venv\Scripts\pip-audit.exe` از اجرای قبلی صفر آسیب‌پذیری شناخته‌شده گزارش کردند؛ GitHub Actions هنوز اجرا نشده است.
- Vercel CLI: نسخهٔ 68.7.0 از npm دریافت شد. `vercel build` با `project_settings_required` نیاز به لینک حساب/پروژه را نشان داد. حالت رسمی بدون اتصال (`vercel dev --local`) نیز اجرا شد، اما روی Windows پیش از شروع Function به‌علت `EPERM` هنگام ساخت symbolic link در cache شکست خورد؛ هیچ Pull، Deploy یا Build خروجی Vercel انجام نشد.
- تلاش اول نصب Playwright در Sandbox بیش از 60 ثانیه بدون خروجی ماند؛ با دسترسی اجرای مجاز، `@playwright/test` نسخهٔ 1.65.2 از npm نصب شد و manifest/lockfile به‌روزرسانی شدند. دانلود Chromium رسمی با پاسخ 403 منطقه‌ای رد شد؛ پیکربندی از Chrome نصب‌شده استفاده کرد، روشی که [مستندات رسمی Playwright](https://playwright.dev/docs/browsers) پشتیبانی می‌کنند. اجرای E2E اول به‌دلیل انتخاب Python سراسریِ بدون Uvicorn شکست خورد؛ config اصلاح شد تا Python مخزن `.venv` را پیدا کند؛ اجرای مجدد 7/7 تست را پاس کرد. مرورگر Chrome برای `github.com/new` صفحه Sign in را نشان داد و Repository ساخته نشد.
- `tests/db/run_local_postgres.ps1`: موفق؛ 32/32 assertion دیتابیس، شامل کنترل RLS/مجوز نقش‌ها، FK مرکب، حداکثر یک مدیر، یک مصاحبه برای کارمند، RPC مصاحبه، کنترل نسخه، پرداخت‌کننده و Restore کامل/رد فایل نامعتبر. Seed: 35 سرویس، 41 قابلیت، 35 پلن و 29 URL لوگوی محلی. اجرای دوباره URL سفارشی مدیر را حفظ کرد. کلاستر موقت PostgreSQL پس از تست متوقف و پاک شد.
- تطبیق Seed و فایل‌های نشان: 29 مسیر از 29 فایل SVG؛ همه فایل‌ها XML معتبر هستند. `npm ls --depth=0` نیز بدون بستهٔ مفقود موفق شد؛ `simple-icons` پس از ساخت asset به‌عنوان وابستگی زمان اجرا حذف شد.
- اجرای نخست سرور در محیط محدود به Loopback پاسخ نداد؛ با اجرای محلی مجاز و اتصال محدود به `127.0.0.1`، مرورگر به Vite رسید و API واقعی بررسی شد. ورود مدیر در سه viewport مرور شد؛ این نتیجه جایگزین E2E کامل برنامه نیست.
- در بازاجرای جاری، Sandbox بدون مجوز Socket اجازهٔ bind روی `127.0.0.1:4173` نداد (WinError 10013) و آزمون smoke پیش از اجرای درخواست‌ها شکست خورد. با مجوز محدود اجرای همان آزمون، ASGI بالا آمد و هر 8 آزمون smoke موفق شد؛ تغییر کد لازم نبود.
- برای تکمیل لوگوهای مفقود، `npm pack @lobehub/icons-static-svg@1.107.0` را بدون افزودن وابستگی امتحان کردم؛ درخواست به mirror npm به‌علت `ENOTFOUND` شکست خورد و هیچ بسته یا فایل پروژه‌ای تغییر نکرد.

## مشکلات شناسایی و رفع‌شده

- اجرای تکراری Migration پایه خطای `policy already exists` می‌داد، چون PostgreSQL برای `CREATE POLICY` و `CREATE TRIGGER` گزینهٔ `IF NOT EXISTS` ندارد. Migration با `DROP ... IF EXISTS` و ساخت مجدد همان Policy/Trigger اصلاح شد؛ اسکریپت آزمون آن را دوبار اجرا می‌کند. اجرای دوبارهٔ Migration دوم در این اصلاح پوشش داده نشده است؛ آن را پس از خطا بدون بررسی تکرار نکنید.
- E2E نخست وضعیت مرحله‌های خالی Wizard را اشتباه کامل نشان داد، چون `[].every(...)` مقدار درست می‌دهد. شرط تکمیل اصلاح شد و آزمون mock اکنون ناقص‌بودن سه مرحله بدون پاسخ را تأیید می‌کند.
- پس از افزودن آزمون mock، پیکربندی smoke آن فایل را هم اجرا می‌کرد و به‌علت خالی‌بودن Supabase ورود مجاز نبود. با محدودکردن `testMatch` هر مجموعه از تنظیم و Build جداگانه خود استفاده می‌کند؛ اجرای نهایی هر دو مجموعه موفق بود.
- اجرای موازی lint و Playwright یک بار هنگام ساخت پوشهٔ `test-results` با خطای موقت ENOENT روبه‌رو شد. مسیرهای خروجی Playwright به ignoreهای ESLint اضافه شدند و اجرای lint پس از آن موفق بود.
- بررسی Wizard در عرض 390px یک سرریز افقی و قرارگیری منوی RTL روی فرم را آشکار کرد؛ محدودیت عرض stepper و جایگذاری لبهٔ منو اصلاح شد و آزمون mock اکنون باز و بسته‌شدن منو و نبود سرریز را بررسی می‌کند. اجرای نخست آزمون منو نیز به‌دلیل انتخابگر مبهم تست شکست خورد؛ انتخابگر به داخل منو محدود و اجرای بعدی موفق شد.
- مرور پاسخ‌های ذخیره‌شده نشان داد برخی مقادیر اطلاعات پایهٔ غیرفعال‌شده در فرم ویرایش یا پنهان می‌شدند یا به‌اشتباه قابل انتخاب مجدد بودند. سرویس، قابلیت، کاربرد، واحد سازمانی، عنوان شغلی و اشتراک قبلی اکنون برای پاسخ تاریخی قابل مشاهده و فقط‌خواندنی‌اند؛ گزینه‌های غیرفعالِ انتخاب‌نشده برای پاسخ جدید نمایش داده نمی‌شوند. آزمون E2E نگهداشت این رفتار و فیلدهای پرداخت/تأمین را بررسی می‌کند.
- افزودن E2E درجا، ناسازگاری fixture با نام API `job-titles` در برابر کلید `job_titles` را آشکار کرد؛ پس از اصلاح نگاشت mock، آزمون هدفمند و مجموعهٔ mock آن زمان موفق شدند. انتخابگرهای تکراری قابلیت/کاربرد نیز برای اثبات انتخاب جداگانهٔ قصد فعلی و آینده به index محدود شدند.
- دو آزمون جدید، همگام‌سازی پس از قطعی اتصال و تعارض چنددستگاهی را پوشش دادند. اجرای اول تست شبکه از API نادرست Playwright و سپس از Fulfill شدن درخواست در حالت Offline شکست خورد؛ تست با `BrowserContext.setOffline` و قطع قطعی درخواست اول اصلاح شد و اجرای مجدد 6/6 را پاس کرد. اجرای آزمون تعارض نیز نشان داد انتخاب مدیر به‌درستی لازم است و نسخهٔ محلی فقط پس از آن جایگزین می‌شود.
- اجرای نخست ریزآزمون عملکرد در assertion تعداد پاسخ‌ها، مصاحبه‌های پیش‌نویس را هم شمرده بود. انتظار اصلاح شد تا با سیاست تحلیل پروژه و حذف پیش‌نویس‌ها از تصمیم خرید هماهنگ باشد؛ ریزآزمون سپس با موفقیت اجرا شد.
- ریزآزمون Excel در داده بزرگ، اسکن همه پاسخ‌ها برای هر کارمند و محاسبه مکرر `max_row` را آشکار کرد. شمار پاسخ‌های کارمند/نقشه پلن‌ها اکنون یک‌بار محاسبه می‌شوند و helper ردیف از شمارنده سطر داخلی Worksheet استفاده می‌کند؛ تست شمارش سرویس و ریزآزمون ۵٬۰۰۰ کارمندی پس از اصلاح موفق شدند.
- اجرای baseline پیش از بهینه‌سازی برای سه ساخت Excel کامل بیش از ۷۰ ثانیه ادامه داشت و به‌صورت دستی متوقف شد؛ این baseline نتیجه موفق محسوب نمی‌شود. پس از اصلاح دو مسیر درجه‌دو، سه اجرای کامل با میانه ۱۰٫۹۹ ثانیه و P95 برابر ۱۱٫۳۴ ثانیه ثبت شدند.
- گردش CRUD مرورگری ابتدا تعارض نسخه را پس از ذخیره پیش‌نویس نشان داد: صف محلی باقی‌مانده با نسخهٔ تازه، ویرایش بعدی را اشتباهاً تعارض تلقی می‌کرد. شرط حذف صف اصلاح شد تا snapshot ذخیره‌شده را با وضعیت و محتوای pending مقایسه کند؛ آزمون اکنون پایان همگام‌سازی، پاک‌شدن صف، ویرایش مجدد، تکمیل و ویرایش دوبارهٔ مصاحبه، حذف/ایجاد مجدد مصاحبه و حذف کارمند را پاس می‌کند. انتخابگر checkbox در تست نیز برای بازشدن dialog تأیید به `click` تغییر یافت.

## محدودیت محیط

- سیستم توسعه فعلی Windows، Python 3.15 و Node.js 22 است. Python هدف `pyproject.toml` و GitHub Actions روی 3.14 تنظیم شده؛ Runtime Vercel با Python 3.14 در این محیط اجرا نشده است.
- Vercel CLI محلی به symbolic linkهای سیستمی نیاز پیدا کرد و Windows اجرای عادی آن را با `EPERM` رد کرد؛ حالت Admin/Developer Mode سیستم تغییر داده نشد. این محدودیت به Runtime میزبانی‌شده نسبت داده نشده است؛ Preview روی Vercel Linux باید جداگانه آزموده شود.
- تست‌های محلی از داده‌های فرضی استفاده کرده‌اند.
- آزمون SQL روی PostgreSQL 18 محلی، Migration/Seed و Policyهای RLS را با نقش‌های PostgreSQL اجرا کرد؛ `auth.users` و `auth.uid()` نمونه بودند و آزمون، سرویس Supabase یا pgTAP اصلی را تأیید نمی‌کند.
- Build Vite در آخرین اجرا، chunk اصلی حدود 267 KiB و chunk نمودار Recharts حدود 429 KiB (فشرده به‌ترتیب حدود 86 و 119 KiB) تولید کرد.
- دسترسی Loopback برای آزمون محلی با اجرای مجاز فراهم شد. Responsive صفحه ورود و smoke flowهای محلی تأیید شده‌اند، اما برای تأیید کل برنامه باید صفحات محافظت‌شده با مدیر Supabase آزمایشی در مرورگر بررسی شوند.
- در اجرای امروز، Uvicorn روی Windows با `--reload` هنگام ساخت subprocess خطا داد؛ اجرای بدون reloader پایدار شد. افزونهٔ Console Ninja در محیط توسعه داخل `vite/bin/vite.js` hook تزریق می‌کند و اتصال محلی‌اش timeout شد؛ فراخوانی مستقیم `vite/dist/node/cli.js` برای Dev و Build موفق بود. هر دو سرور محلی اکنون روی `127.0.0.1` اجرا هستند.

## تست‌های نیازمند حساب مالک

1. تأیید کنید داده‌های موجود در پروژهٔ Supabase آزمایشی همگی ساختگی‌اند؛ سپس CRUD و Wizard با رکورد آزمایشی مجزا بررسی می‌شود.
2. Repository GitHub را Private کنید، کد را push کنید، به Vercel وصل کنید، Environment Variables را تنظیم و Preview/route را بررسی کنید.

راهنمای مرحله‌به‌مرحله در [DEPLOYMENT.md](DEPLOYMENT.md) است.

## تشخیص قطعی خطای استقرار — 2026-12-08

Runtime Logs مالک نشان داد import فایل server.py با `ModuleNotFoundError: No module named 'fastapi'` متوقف می‌شود. هشدار static علت تأییدشدهٔ این شکست نبود. وابستگی‌ها در requirements.txt وجود داشتند ولی در بخش project.dependencies فایل pyproject.toml تعریف نشده بودند. هر پنج وابستگی زمان اجرا اکنون در manifest پروژه هم تعریف شده‌اند. build.py پیش از ساخت Frontend، import این پنج بسته را بررسی می‌کند تا محیط فاقد وابستگی به‌اشتباه Build موفق اعلام نکند. تست تطابق دو manifest نیز اضافه شد؛ پنج تست پیکربندی موفق‌اند. این بررسی محلی، نصب و بسته‌بندی Vercel را اثبات نمی‌کند.

مالک باید این اصلاح را commit/push کند و Deployment تازه را بدون استفاده از Build Cache بسازد. سپس /api/health، صفحه اصلی و مسیر مستقیم /employees بررسی شوند. علت خطای فعلی مشخص است، اما موفقیت نسخه اصلاح‌شده در Vercel هنوز تأیید نشده است. Root Directory ریشه مخزن، Preset برابر FastAPI، Build Command برابر python build.py و Install/Output بدون Override بمانند. هیچ تغییر دیتابیس لازم نیست.


## اصلاحیه پاسخ‌های اختیاری — 2026-12-08

طبق درخواست جدید مالک، به‌جز نام کارمند (برای شناسایی رکورد)، انتخاب سرویس و همه جزئیات پرسشنامه اختیاری‌اند. ثبت نهایی با پاسخ‌های خالی مجاز است و completed به معنی پایان ثبت مدیر است، نه پاسخ‌داشتن همه سؤال‌ها. پاسخ خالی null می‌ماند؛ با عدم استفاده یا عدم نیاز برابر نیست. سؤال کاربرد اکنون «برای چه کاری استفاده می‌کند؟» و پیشنهاد کار دیگر «برای چه کار دیگری می‌تواند مفید باشد؟» است؛ تفکیک داده‌های فعلی و پیشنهادی برای حفظ پاسخ‌های قبلی و گزارش‌ها باقی است. مراحل پاسخ‌نداده با «اختیاری / بدون پاسخ» مشخص می‌شوند. قیود تعلق قابلیت/اشتراک به سرویس، امنیت و کنترل نسخه همچنان برقرارند.

Migration افزایشی `supabase/migrations/202612080001_optional_interview_answers.sql` باید پس از Migrationهای قبلی در Supabase SQL Editor اجرا شود؛ حذف جدول یا بازاجرای schema اولیه لازم نیست. این فایل فقط تابع اعتبارسنجی ثبت نهایی را جایگزین می‌کند و رکوردهای قبلی را تغییر نمی‌دهد. سپس کد جدید Push/Deploy شود. اعمال روی Supabase/Vercel هنوز انجام نشده است.

تست محلی: Build و TypeScript موفق؛ Ruff و ESLint موفق؛ Python برابر 48 passed و 1 skipped؛ Migration جدید و 35 assertion SQL روی PostgreSQL موقت موفق، شامل ثبت نهایی فقط با نام، سرویس بدون جزئیات و استفاده/نیاز بدون قابلیت/کاربرد/اشتراک. pgTAP نصب نبود و assertion compatibility استفاده شد. پاسخ‌های فاقد usage در داشبورد و Excel به عنوان کاربر یا عدم استفاده قطعی طبقه‌بندی نمی‌شوند.

بازاجرای مرورگر برای اصلاح پاسخ اختیاری: 10 جریان قبلی با Auth/API ساختگی موفق شدند. آزمون جدید ثبت نهایی با نام و سرویس بدون جزئیات نیز جداگانه موفق شد و payload واقعی درخواست را برای usage_type و future_need_status برابر null بررسی کرد. اجرای اول این آزمون به دلیل خواندن services از mock که آن را ذخیره نمی‌کرد شکست خورد؛ assertion به بدنه درخواست ارسال‌شده منتقل شد و بازاجرا 1/1 موفق بود. تلاش نخست فیلتر آزمون با npm آرگومان grep را عبور نداد و No tests found داد؛ با فراخوانی مستقیم Playwright اجرا شد. هیچ‌یک آزمون Supabase/Vercel زنده نیست.


## اصلاحیه نهایی کاربردها — 2026-12-08

طبق توضیح صریح مالک، کاربردها دیگر تفکیک فعلی/آینده ندارند. Wizard و بازبینی فقط یک فهرست اختیاری دارند: «برای چه کارهایی از این هوش مصنوعی استفاده می‌کند؟». انتخاب‌های قدیمی از هر دو intent با اجتماع شناسه‌ها و بدون تکرار نمایش داده می‌شوند؛ تغییر استفاده/نیاز انتخاب کاربردها را پاک نمی‌کند. API ذخیره مصاحبه کاربردها را با intent داخلی used و بدون تکرار ذخیره می‌کند؛ intent ورودی اختیاری و مقدار needed قدیمی نیز پذیرفته می‌شود. ستون intent برای سازگاری با Backupهای قدیمی در دیتابیس باقی است؛ هیچ migration یا حذف خودکار داده اجرا نشده است. هنگام ذخیره صریح مصاحبه، انتخاب‌های قبلی به فهرست واحد تبدیل می‌شوند.

داشبورد هر دو نوع رکورد قدیمی را برای کاربردها می‌خواند و کارکنان را یکتا می‌شمارد. Excel در Sheet Usage فقط شناسه کارمند، نام، سرویس و کاربرد دارد و رکوردهای قدیمی تکراری را ادغام می‌کند؛ هشت Sheet حفظ شده‌اند. Backup/Restore خام همچنان رکوردهای قدیمی را بدون تغییر حفظ می‌کند. این تصمیم فقط درباره کاربرد است؛ تفکیک قابلیت‌ها و سؤال مستقل نیاز سرویس تغییر نکرده است. این اصلاح به Migration تازه نیاز ندارد؛ Migration پاسخ‌های اختیاری مرحله قبل باید قبلاً اعمال شده باشد. انتشار زنده هنوز انجام نشده است.

نتیجه آزمون اصلاح فهرست کاربردها: 50 تست Python موفق، 1 Integration بدون دسترسی Skip؛ Build/TypeScript، Ruff و ESLint موفق؛ 11 تست مرورگر با Auth/API ساختگی موفق، شامل نمایش یک‌باره کاربرد قدیمی دو intent و افزودن درجا. تست Excel، ادغام رکوردهای used/needed در یک سطر بدون برچسب زمان را تأیید کرد؛ تست API پذیرش ورودی قدیمی و canonicalization را پوشش داد. Build اول پس از تغییر شاخه purposes به‌علت cast غیرضروری FeatureChoice/PurposeChoice شکست خورد؛ منطق toggle قابلیت جدا و Build دوباره موفق شد. استقرار زنده اجرا نشده است.
