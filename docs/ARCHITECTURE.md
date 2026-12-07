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

## مرورگر و CSP

Vercel هدرهای `X-Content-Type-Options`، `X-Frame-Options`، `Referrer-Policy`، `Permissions-Policy` و CSP می‌فرستد. CSP به همان origin و دامنه Supabase پروژه محدود است؛ فونت Vazirmatn به‌صورت dependency محلی bundle می‌شود.

## Phase 0

شامل صفحه وضعیت React، `/api/health` عمومی و فاقد داده حساس، آزمون ورود مدیر، خواندن `app_settings` با RLS، و دانلود فایل Excel کاملاً فرضی است. مسیر Excel Phase 0 در محیط production غیرفعال است.

## وضعیت پیاده‌سازی فعلی

- تمام APIها در `backend/app/api/` گروه‌بندی شده‌اند: سلامت/احراز، کارمندان/مصاحبه/اطلاعات پایه/داشبورد، و گزارش Excel/Backup.
- درخواست Supabase با JWT همان مدیر احراز‌شده انجام می‌شود؛ لایه Backend نقش Service Role یا کلید دورزننده RLS ندارد.
- `save_interview` ذخیره کارمند، مصاحبه و ردیف‌های پاسخ را در یک RPC تراکنشی انجام می‌دهد؛ کنترل `version` تغییر هم‌زمان را به `409` تبدیل می‌کند.
- Frontend به‌صورت route-based بارگذاری تنبل می‌شود تا نمودارهای Recharts در اولین دانلود صفحه ورود بارگیری نشوند.
- صف تغییرات موقت فقط در `sessionStorage` مرورگر است. پس از تأیید ذخیره از صف پاک می‌شود و هنگام خروج امن مدیر نیز پاک می‌شود؛ حالت آفلاین کامل، Service Worker یا پس‌زمینه پایدار پیاده نشده است.
- فایل Backup دارای Schema نسخه 1 است. Restore کل داده‌های دامنه و تنظیمات را جایگزین می‌کند؛ `admin_users` برای جلوگیری از تغییر مالکیت/دسترسی با Backup جابه‌جا نمی‌شود.
- درخواست‌های اعتبارسنجی/بازیابی JSON با gzip ارسال می‌شوند تا سقف پیش‌فرض 4.5 MB درخواست Vercel بدون پلن حافظه بزرگ‌تر رعایت شود؛ حجم خام Backup تا 20 MiB است.
- ایجاد کارمند و مصاحبه اولیه با RPC واحد و تراکنشی انجام می‌شود تا خطای درخواست دوم نتواند کارمند بدون مصاحبه بسازد.
- تنظیم نام برنامه و سازمان پس از ورود، در سربرگ مدیریت/عنوان مرورگر و در Metadata خروجی Excel منعکس می‌شود.

## مسیر Frontend روی Vercel

`app.frontend("/", directory="frontend/dist", fallback="index.html")` پس از ساخت Vite ثبت می‌شود. در Vercel، API به FastAPI Function می‌رود و فایل‌های Frontend می‌توانند از CDN ارائه شوند. برای fallback `index.html`، درخواست navigation باید `GET/HEAD`، بدون پسوند در بخش آخر URL و دارای `Accept: text/html` باشد. این رفتار در محیط محلی آزمایش شده؛ Deploy واقعی هنوز نداریم. تنظیمات رسمی: [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi).

تصاویر لوگو از URLهای HTTPS تنظیم‌شده در اطلاعات پایه خوانده می‌شوند؛ CSP تصاویر HTTPS را اجازه می‌دهد. اسکریپت و API همچنان به مبدأ خود برنامه و دامنه Supabase محدود هستند.
