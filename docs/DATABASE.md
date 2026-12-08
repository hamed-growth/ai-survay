# پایگاه داده

Migration `202612070001`، `admin_users` و `app_settings` را می‌سازد. Migration `202612070002` جداول دامنه، قیدها، RPCهای اتمی و RLS را می‌سازد. ترتیب اجرا با نام timestamp در `supabase/migrations/` است؛ `supabase/seed.sql` کاتالوگ‌های فرضی قابل ویرایش را درج می‌کند.

## قیود اصلی

- UUID برای شناسه‌های دامنه.
- `admin_users.singleton` یکتا و همیشه `true` است؛ در نسخه اول فقط یک مدیر مجاز می‌تواند ثبت شود.
- `employees.full_name` عمداً یکتا نیست.
- `interviews.employee_id` یکتا است.
- حذف employee با cascade به interview و پاسخ‌هایش؛ حذف interview پاسخ‌ها را پاک می‌کند و employee را نگه می‌دارد.
- حذف اطلاعات پایه وابسته با FK `RESTRICT`؛ غیرفعال‌سازی به‌جای حذف.
- قابلیت و پلن توسط FK مرکب به سرویس مربوط متصل می‌شوند.
- رابطه ویژگی با کلید یکتای `(interview_service_id, feature_id, intent)` ذخیره می‌شود تا دو intent برای یک قابلیت ثبت شوند.
- قیمت نامعلوم `NULL`، نه صفر.
- تنظیمات برنامه سراسری است و `updated_by` مدیر تغییر‌دهنده را ثبت می‌کند.
- `interviews` دارای `created_at`, `updated_at`, `completed_at`, `version` است؛ یکتایی `employee_id` وجود حداکثر یک مصاحبه جاری را تضمین می‌کند.
- هر پاسخ سرویس، `future_need_status` مستقل از `usage_type` دارد. قابلیت‌ها و کاربردها با intentهای مستقل `used` و `needed` نگهداری می‌شوند.
- پاسخ پرداخت‌کننده و تقبل هزینه توسط شرکت فقط برای اشتراک پولی فعلی گرفته می‌شود؛ `company_funding_request` از خرید یا ارتقای اشتراک آینده جداست.
- شناسه‌های دامنه UUID هستند؛ `ai_services.slug/name_key`, `departments.name_key`, `job_titles.name_key`, `usage_purposes.name_key` و نام‌های ترکیبی سرویس/اشتراک/قابلیت Unique هستند.
- `ai_plans(service_id,id)` و `ai_features(service_id,id)` کلید یکتای مرکب دارند تا FK پاسخ، قابلیت یا پلن متعلق به سرویس دیگر را رد کند.
- کاتالوگ‌های استفاده‌شده حذف فیزیکی نمی‌شوند؛ غیرفعال می‌شوند. نام و شناسه گزینه‌های تاریخی باقیمانده‌اند تا پاسخ قبلی قابل نمایش و گزارش باشد.
- حذف مصاحبه فقط پاسخ‌های وابسته را Cascade می‌کند و کارمند را باقی می‌گذارد؛ حذف کارمند، مصاحبه و پاسخ‌هایش را Cascade می‌کند. حذف واحد/عنوان در صورت استفاده با `RESTRICT` رد می‌شود.
- بازیابی JSON با `restore_full_backup` در یک تراکنش داده‌های دامنه و تنظیمات را جایگزین می‌کند؛ اعتبارسنجی/مجوز مدیر/عبارت تأیید لازم است و جدول `admin_users` به‌عمد خارج از Backup باقی می‌ماند.
- ساخت کارمند و مصاحبه آغازین در `create_employee_with_interview` داخل یک تراکنش انجام می‌شود؛ خطا در ایجاد هرکدام، هر دو درج را لغو می‌کند.

## جدول‌ها

`admin_users`, `app_settings`, `departments`, `job_titles`, `ai_categories`, `ai_services`, `ai_features`, `ai_plans`, `usage_purposes`, `employees`, `interviews`, `interview_ai_services`, `interview_service_features`, `interview_service_purposes`.

هر جدول در دامنه داده از RLS برخوردار است. مجوزهای عملیات `anon` بسته‌اند؛ نقش `authenticated` فقط در صورت حضور `auth.uid()` در allowlist می‌تواند داده‌ها را ببیند/تغییر دهد. مسیرهای عادی Backend با JWT مدیر کار می‌کنند و از Service Role استفاده نمی‌کنند.

## آزمون‌های دیتابیس

`supabase/tests/phase0_rls.test.sql`, `domain_rls.test.sql`, `domain_constraints.test.sql` و `domain_rpc.test.sql` آزمون‌های pgTAP برای RLS، مجوز نقش‌ها، قیود، ذخیره مصاحبه، تعارض نسخه و Restore کامل‌اند. اجرای واقعی محلی با `tests/db/run_local_postgres.ps1` روی PostgreSQL 18 انجام می‌شود؛ اگر pgTAP نصب نباشد از assertion shim موقت استفاده می‌کند و `auth.users`/`auth.uid()` را شبیه‌سازی می‌کند. این آزمون، جایگزین اتصال به Supabase واقعی نیست.

Migrationها در `supabase/migrations/` نگهداری می‌شوند. تست SQL RLS در `supabase/tests/` قرار می‌گیرد.


## اصلاحیه پاسخ‌های اختیاری — 2026-12-08

طبق درخواست جدید مالک، به‌جز نام کارمند (برای شناسایی رکورد)، انتخاب سرویس و همه جزئیات پرسشنامه اختیاری‌اند. ثبت نهایی با پاسخ‌های خالی مجاز است و completed به معنی پایان ثبت مدیر است، نه پاسخ‌داشتن همه سؤال‌ها. پاسخ خالی null می‌ماند؛ با عدم استفاده یا عدم نیاز برابر نیست. سؤال کاربرد اکنون «برای چه کاری استفاده می‌کند؟» و پیشنهاد کار دیگر «برای چه کار دیگری می‌تواند مفید باشد؟» است؛ تفکیک داده‌های فعلی و پیشنهادی برای حفظ پاسخ‌های قبلی و گزارش‌ها باقی است. مراحل پاسخ‌نداده با «اختیاری / بدون پاسخ» مشخص می‌شوند. قیود تعلق قابلیت/اشتراک به سرویس، امنیت و کنترل نسخه همچنان برقرارند.

Migration افزایشی `supabase/migrations/202612080001_optional_interview_answers.sql` باید پس از Migrationهای قبلی در Supabase SQL Editor اجرا شود؛ حذف جدول یا بازاجرای schema اولیه لازم نیست. این فایل فقط تابع اعتبارسنجی ثبت نهایی را جایگزین می‌کند و رکوردهای قبلی را تغییر نمی‌دهد. سپس کد جدید Push/Deploy شود. اعمال روی Supabase/Vercel هنوز انجام نشده است.

تست محلی: Build و TypeScript موفق؛ Ruff و ESLint موفق؛ Python برابر 48 passed و 1 skipped؛ Migration جدید و 35 assertion SQL روی PostgreSQL موقت موفق، شامل ثبت نهایی فقط با نام، سرویس بدون جزئیات و استفاده/نیاز بدون قابلیت/کاربرد/اشتراک. pgTAP نصب نبود و assertion compatibility استفاده شد. پاسخ‌های فاقد usage در داشبورد و Excel به عنوان کاربر یا عدم استفاده قطعی طبقه‌بندی نمی‌شوند.
