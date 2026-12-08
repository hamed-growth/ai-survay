import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowDownToLine, CircleAlert, FileArchive, FileSpreadsheet, RotateCcw, Search, ShieldCheck, Upload } from 'lucide-react'
import { useAuth, useToast } from '../lib/contexts'
import { apiRequest, backupRequestBody, hasPendingChanges, type Employee } from '../lib/api'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SearchableSelect } from '../components/ui/SearchableSelect'

type BackupValidation = { valid: boolean; schema_version: number; checksum: string; counts: Record<string, number>; will_replace_all_data: boolean }
type EmployeeList = { items: Employee[]; count: number }
const tableNames: Record<string, string> = {
  departments: 'واحدها', job_titles: 'عنوان‌های شغلی', ai_categories: 'دسته‌بندی سرویس', ai_services: 'سرویس‌ها',
  ai_features: 'قابلیت‌ها', ai_plans: 'اشتراک‌ها', usage_purposes: 'کاربردها', employees: 'کارکنان', interviews: 'مصاحبه‌ها',
  interview_ai_services: 'پاسخ سرویس‌ها', interview_service_features: 'پاسخ قابلیت‌ها', interview_service_purposes: 'پاسخ کاربردها', app_settings: 'تنظیمات',
}

export function DataManagementPage() {
  const { session } = useAuth()
  const notify = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [employeeCount, setEmployeeCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [backup, setBackup] = useState<Record<string, unknown> | null>(null)
  const [validation, setValidation] = useState<BackupValidation | null>(null)
  const [restorePhrase, setRestorePhrase] = useState('')
  const [restoreDialog, setRestoreDialog] = useState(false)
  const [restoring, setRestoring] = useState(false)

  const loadEmployees = useCallback(async (search = '') => {
    if (!session) return
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ limit: '200' })
      if (search.trim()) params.set('q', search.trim())
      const response = await apiRequest<EmployeeList>(`/api/employees?${params}`, session.accessToken)
      setEmployees(response.items)
      setEmployeeCount(response.count)
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'فهرست کارکنان دریافت نشد.') }
    finally { setLoading(false) }
  }, [session])
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadEmployees(employeeSearch) }, employeeSearch ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [loadEmployees, employeeSearch])

  async function downloadExcel(employeeId?: string) {
    if (!session) return
    try {
      const response = await fetch(`/api/exports/excel${employeeId ? `?employee_id=${employeeId}` : ''}`, { headers: { Authorization: `Bearer ${session.accessToken}` } })
      if (!response.ok) throw new Error('تهیه فایل Excel انجام نشد.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `گزارش-نیازسنجی-${employeeId ? 'کارمند-' : ''}${new Date().toISOString().slice(0, 10)}.xlsx`
      anchor.click()
      URL.revokeObjectURL(url)
      notify(employeeId ? 'Excel کارمند دریافت شد.' : 'Excel کامل دریافت شد؛ اطلاعات سامانه حفظ شده‌اند.')
    } catch (downloadError) { notify(downloadError instanceof Error ? downloadError.message : 'دانلود انجام نشد.', 'error') }
  }

  async function downloadJsonBackup() {
    if (!session) return
    try {
      const response = await fetch('/api/backup/json', { headers: { Authorization: `Bearer ${session.accessToken}` } })
      if (!response.ok) throw new Error('تهیه پشتیبان JSON انجام نشد.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `ai-needs-backup-${new Date().toISOString().slice(0, 10)}.json`
      anchor.click()
      URL.revokeObjectURL(url)
      notify('پشتیبان کامل JSON دریافت شد. داده‌های اصلی حذف نشده‌اند.')
    } catch (backupError) { notify(backupError instanceof Error ? backupError.message : 'پشتیبان‌گیری انجام نشد.', 'error') }
  }

  async function parseBackup(file?: File) {
    if (!file || !session) return
    setBackup(null)
    setValidation(null)
    setRestorePhrase('')
    if (file.size > 20 * 1024 * 1024) { setError('حجم فایل از ۲۰ مگابایت بیشتر است.'); return }
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>
      const request = await backupRequestBody(parsed)
      const valid = await apiRequest<BackupValidation>('/api/backup/validate', session.accessToken, { method: 'POST', body: request.body, headers: request.headers })
      setBackup(parsed)
      setValidation(valid)
      setError('')
    } catch (parseError) { setError(parseError instanceof Error ? parseError.message : 'فایل JSON معتبر نیست.') }
  }

  async function restore() {
    if (!session || !backup || !validation || restorePhrase !== 'RESTORE') return
    setRestoring(true)
    try {
      const request = await backupRequestBody({ backup, confirm_phrase: restorePhrase })
      await apiRequest('/api/backup/restore', session.accessToken, { method: 'POST', body: request.body, headers: request.headers })
      setRestoreDialog(false)
      setBackup(null)
      setValidation(null)
      setRestorePhrase('')
      notify('بازیابی کامل شد؛ داده‌های برنامه با پشتیبان جایگزین شدند.')
      await loadEmployees(employeeSearch)
    } catch (restoreError) { notify(restoreError instanceof Error ? restoreError.message : 'بازیابی انجام نشد.', 'error') }
    finally { setRestoring(false) }
  }

  return (
    <div className="page-stack" dir="rtl">
      <div className="page-intro-row"><div><p className="eyebrow">خروجی‌گرفتن داده را تغییر نمی‌دهد</p><h2>Excel و پشتیبان‌گیری</h2><p>Excel خروجی مدیریتی اصلی است؛ JSON برای بازیابی کامل فنی استفاده می‌شود.</p></div><span className="secure-label"><ShieldCheck size={16} /> دسترسی مدیر</span></div>
      {error && <div className="form-alert error"><CircleAlert size={16} />{error}</div>}
      {hasPendingChanges() && <div className="form-alert warning"><AlertTriangle size={17} />یک پیش‌نویس همگام‌نشده در این مرورگر وجود دارد. پیش از بازیابی، آن را ذخیره کنید یا از Wizard خارج شوید.</div>}
      <section className="data-action-grid">
        <article className="surface-card data-action-card"><span className="data-action-icon excel"><FileSpreadsheet size={22} /></span><div><h3>خروجی مدیریتی Excel</h3><p>هشت Sheet فارسی، راست‌چین، فیلترپذیر و با شناسه کارمند. خروجی‌گرفتن هیچ داده‌ای را حذف نمی‌کند.</p></div><button className="button button-primary" onClick={() => void downloadExcel()}><ArrowDownToLine size={16} /> دریافت Excel کامل</button><label className="search-box"><Search size={16} /><input value={employeeSearch} onChange={(event) => { setEmployeeSearch(event.target.value); setSelectedEmployee('') }} placeholder="جستجو برای خروجی تک‌کارمند" aria-label="جستجوی کارمند برای Excel" /></label><div className="inline-select-row"><SearchableSelect label="کارمند برای Excel" placeholder="یک کارمند انتخاب کنید" value={selectedEmployee} options={employees.map((employee) => [employee.id, employee.full_name])} onChange={setSelectedEmployee} /><button className="button button-secondary" onClick={() => void downloadExcel(selectedEmployee)} disabled={!selectedEmployee}><ArrowDownToLine size={15} /> خروجی تک‌کارمند</button></div>{loading && <small>در حال بارگذاری فهرست…</small>}{employeeCount > employees.length && <small>تعداد {employeeCount.toLocaleString('fa-IR')} نتیجه است؛ برای محدودکردن فهرست، جستجوی دقیق‌تری وارد کنید.</small>}</article>
        <article className="surface-card data-action-card"><span className="data-action-icon json"><FileArchive size={22} /></span><div><h3>پشتیبان فنی JSON</h3><p>نسخه Schema و همه جداول برنامه در یک فایل. این فایل جایگزین Excel نیست و برای نگهداری امن نزد مالک است.</p></div><button className="button button-secondary" onClick={() => void downloadJsonBackup()}><ArrowDownToLine size={16} /> دریافت پشتیبان JSON</button><div className="backup-note"><ShieldCheck size={15} /><span>هیچ داده‌ای پس از خروجی حذف یا تغییر نمی‌کند.</span></div></article>
      </section>
      <section className="surface-card restore-card"><div className="section-heading"><div className="section-icon"><RotateCcw size={17} /></div><div><h3>بازیابی کامل پشتیبان</h3><p>ابتدا فایل اعتبارسنجی می‌شود؛ بازیابی ادغام جزئی ندارد و همه اطلاعات موجود را جایگزین می‌کند.</p></div></div><div className="restore-upload"><input ref={fileInput} type="file" accept="application/json,.json" onChange={(event) => void parseBackup(event.target.files?.[0])} /><button className="button button-secondary" onClick={() => fileInput.current?.click()}><Upload size={16} /> انتخاب فایل JSON</button><span>حداکثر ۲۰ مگابایت</span></div>
        {validation && <div className="validation-summary"><div className="validation-title"><ShieldCheck size={18} /><div><strong>ساختار فایل معتبر است</strong><small>Schema نسخه {validation.schema_version} · اثرانگشت {validation.checksum.slice(0, 16)}…</small></div></div><div className="backup-count-grid">{Object.entries(validation.counts).map(([table, count]) => <span key={table}>{tableNames[table] ?? table}<strong>{Number(count).toLocaleString('fa-IR')}</strong></span>)}</div><div className="form-alert warning"><AlertTriangle size={17} />این عملیات تمام داده‌های فعلی برنامه را جایگزین می‌کند. ابتدا نسخه پشتیبان فعلی خود را دریافت کنید.</div><button className="button button-danger" disabled={hasPendingChanges()} onClick={() => setRestoreDialog(true)}>آغاز بازیابی کامل</button></div>}
      </section>
      {restoreDialog && <ConfirmDialog title="تأیید نهایی بازیابی کامل" danger confirmLabel="جایگزینی کامل داده‌ها" busy={restoring} confirmDisabled={restorePhrase !== 'RESTORE'} onCancel={() => setRestoreDialog(false)} onConfirm={() => void restore()}><p>همه جدول‌های داده‌ای با فایل «{backup ? String((backup as { generated_at?: string }).generated_at ?? 'پشتیبان انتخاب‌شده') : 'پشتیبان'}» جایگزین می‌شوند. عملیات داخل یک تراکنش اجرا می‌شود؛ در صورت خطا پایگاه داده به حالت قبل می‌ماند.</p><label className="field-label confirm-phrase">برای ادامه، عبارت <strong>RESTORE</strong> را وارد کنید<input className="field-input" value={restorePhrase} onChange={(event) => setRestorePhrase(event.target.value)} autoComplete="off" /></label>{restorePhrase !== 'RESTORE' && <small className="field-error">عبارت تأیید دقیقاً RESTORE باشد.</small>}</ConfirmDialog>}
    </div>
  )
}
