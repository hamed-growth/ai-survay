# Roadmap و معیارهای پذیرش

وزن‌ها جمعاً 100٪ هستند. درصد پیشرفت هر فاز بر پایه قابلیت‌های واقعی و مدرک تست محاسبه می‌شود. دروازه‌های حساب و سرویس بیرونی جدا ثبت می‌شوند و با آماده‌بودن کد به‌تنهایی Pass نمی‌گیرند.

| فاز | وزن | معیار خروج |
|---|---:|---|
| Phase 0 — آزمون استقرار | 8٪ | اجرای React/Vite و FastAPI، API، Supabase Auth/RLS، متغیرها، دانلود Excel نمونه، routing و Build هدف Vercel |
| Phase 1 — Foundation | 12٪ | ساختار قابل انتشار، RTL design system، Auth مدیر، تنظیمات سراسری، CI و تنظیم محیط‌ها |
| Phase 2 — Database & Master Data | 14٪ | ERD/Migration/Seed، FK و Unique Constraint، RLS، سیاست حذف، CRUD اطلاعات پایه |
| Phase 3 — Wizard & Employee Management | 22٪ | ایجاد/ویرایش/حذف کارمند و مصاحبه، فرم پویا، autosave، نگهداری پاسخ، صف موقت، conflict handling |
| Phase 4 — Dashboard & Analytics | 14٪ | KPIها، نمودارها و فیلترها؛ تعریف مخرج درصدها؛ تفکیک خرید، ارتقا، حفظ اشتراک و انتقال هزینه |
| Phase 5 — Excel & JSON Backup | 10٪ | ۸ Sheet، فیلتر و خروجی تک‌کارمند، Formula Injection protection، Backup نسخه‌دار، اعتبارسنجی پیش از Restore کامل |
| Phase 6 — Quality Assurance & Security | 12٪ | Frontend/Backend/API/DB/RLS/Auth/Integration/E2E/Responsive/Excel/Backup/Performance و Deploy checks |
| Phase 7 — Documentation & Deployment | 8٪ | مستندات محلی و انتشار، GitHub/Vercel، بررسی محدودیت پلن و آموزش اقدام مالک |

## وضعیت فعلی

درصد هر فاز، مدرک تست، محدودیت‌ها و موانع خارجی در [PROGRESS.md](PROGRESS.md) و [TEST_REPORT.md](TEST_REPORT.md) ثبت می‌شوند. در حال حاضر Phase 0 تا Phase 7 کد محلی و مستندات دارند؛ تأیید زنده Supabase و انتشار Vercel به حساب مالک وابسته است.
