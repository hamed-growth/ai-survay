# پایگاه داده

Phase 0 migration، `admin_users` و `app_settings` را می‌سازد. Migrationهای بعدی شامل employees، interviews، departments، job_titles، ai_categories، ai_services، ai_features، ai_plans، usage_purposes، روابط پاسخ، قیمت‌ها و settings هستند.

## قیود اصلی

- UUID برای شناسه‌های دامنه.
- `employees.full_name` عمداً یکتا نیست.
- `interviews.employee_id` یکتا است.
- حذف employee با cascade به interview و پاسخ‌هایش؛ حذف interview پاسخ‌ها را پاک می‌کند و employee را نگه می‌دارد.
- حذف اطلاعات پایه وابسته با FK `RESTRICT`؛ غیرفعال‌سازی به‌جای حذف.
- قابلیت و پلن توسط FK مرکب به سرویس مربوط متصل می‌شوند.
- رابطه ویژگی با کلید یکتای `(interview_service_id, feature_id, intent)` ذخیره می‌شود تا دو intent برای یک قابلیت ثبت شوند.
- قیمت نامعلوم `NULL`، نه صفر.
- تنظیمات برنامه سراسری است و `updated_by` مدیر تغییر‌دهنده را ثبت می‌کند.

Migrationها در `supabase/migrations/` نگهداری می‌شوند. تست SQL RLS در `supabase/tests/` قرار می‌گیرد.
