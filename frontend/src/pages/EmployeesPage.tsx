import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, CircleAlert, Plus, Search, Trash2, UserRound, Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { useAuth, useToast } from '../lib/contexts'
import { apiRequest, getReferenceData, type Employee, type ReferenceData } from '../lib/api'

type EmployeeList = { items: Employee[]; count: number; limit: number; offset: number }
const PAGE_SIZE = 50

export function EmployeesPage() {
  const { session } = useAuth()
  const sessionRef = useRef(session)
  sessionRef.current = session
  const navigate = useNavigate()
  const notify = useToast()
  const [rows, setRows] = useState<Employee[]>([])
  const [reference, setReference] = useState<ReferenceData | null>(null)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const [deletingInterview, setDeletingInterview] = useState<Employee | null>(null)
  const [creatingInterviewId, setCreatingInterviewId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const token = sessionRef.current?.accessToken
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (statusFilter) params.set('status', statusFilter)
      params.set('limit', String(PAGE_SIZE))
      params.set('offset', String(offset))
      const [list, ref] = await Promise.all([
        apiRequest<EmployeeList>(`/api/employees?${params}`, token),
        getReferenceData(token),
      ])
      setRows(list.items)
      setTotal(list.count)
      setReference(ref)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'فهرست کارکنان دریافت نشد.')
    } finally { setLoading(false) }
  }, [query, statusFilter, offset])

  useEffect(() => { void load() }, [load])

  async function removeEmployee() {
    if (!session || !deleting) return
    try {
      await apiRequest(`/api/employees/${deleting.id}?confirm=true`, session.accessToken, { method: 'DELETE' })
      setDeleting(null)
      notify('کارمند و مصاحبه وابسته حذف شدند.')
      void load()
    } catch (deleteError) {
      notify(deleteError instanceof Error ? deleteError.message : 'حذف انجام نشد.', 'error')
    }
  }

  async function removeInterview() {
    if (!session || !deletingInterview) return
    try {
      await apiRequest(`/api/employees/${deletingInterview.id}/interview?confirm=true`, session.accessToken, { method: 'DELETE' })
      notify('مصاحبه و پاسخ‌هایش حذف شدند؛ اطلاعات کارمند باقی ماند.')
      setDeletingInterview(null)
      void load()
    } catch (deleteError) {
      notify(deleteError instanceof Error ? deleteError.message : 'حذف مصاحبه انجام نشد.', 'error')
    }
  }

  async function createInterview(employee: Employee) {
    if (!session) return
    setCreatingInterviewId(employee.id)
    try {
      await apiRequest(`/api/employees/${employee.id}/interview`, session.accessToken, { method: 'POST' })
      notify('مصاحبه جدید ایجاد شد؛ می‌توانید پاسخ‌ها را ثبت کنید.')
      navigate(`/employees/${employee.id}/edit`)
    } catch (createError) {
      notify(createError instanceof Error ? createError.message : 'ایجاد مصاحبه انجام نشد.', 'error')
      void load()
    } finally { setCreatingInterviewId(null) }
  }

  const lookup = (rows: Array<Record<string, unknown>> | undefined, id: string | null, key: string) =>
    String(rows?.find((row) => row.id === id)?.[key] ?? '—')

  return (
    <div className="page-stack" dir="rtl">
      <div className="page-intro-row"><div><p className="eyebrow">مدیریت فهرست و ثبت مصاحبه</p><h2>کارکنان</h2><p>پیش‌نویس از هر دستگاه قابل ادامه است و تغییرات هم‌زمان با نسخه‌گذاری محافظت می‌شوند.</p></div><Link className="button button-primary" to="/employees/new"><Plus size={17} /> مصاحبه جدید</Link></div>
      <section className="surface-card employee-filter"><label className="search-box"><Search size={17} /><input value={query} onChange={(event) => { setOffset(0); setQuery(event.target.value) }} placeholder="جستجو بر اساس نام کارمند" aria-label="جستجوی کارمند" /></label><select className="field-input status-select" value={statusFilter} onChange={(event) => { setOffset(0); setStatusFilter(event.target.value) }} aria-label="فیلتر وضعیت مصاحبه"><option value="">همه وضعیت‌ها</option><option value="completed">تکمیل‌شده</option><option value="draft">پیش‌نویس</option></select><span className="employee-total"><Users size={16} /> {total.toLocaleString('fa-IR')} نفر</span></section>
      {error && <div className="form-alert error"><CircleAlert size={17} />{error}<button className="text-button" onClick={() => void load()}>تلاش دوباره</button></div>}
      {loading ? <div className="skeleton-list">{[1, 2, 3].map((item) => <div className="skeleton-card" key={item} />)}</div> : rows.length ? <section className="employee-list">
        {rows.map((employee) => {
          const status = employee.interview?.status ?? 'missing'
          return <article className="employee-row surface-card" key={employee.id}>
            <span className="employee-avatar"><UserRound size={20} /></span>
            <div className="employee-main"><div className="employee-name-line"><strong>{employee.full_name}</strong><span className={`state-badge ${status}`}>{status === 'completed' ? 'تکمیل‌شده' : status === 'draft' ? 'پیش‌نویس' : 'بدون مصاحبه'}</span></div><div className="employee-subline"><span>{lookup(reference?.departments, employee.department_id, 'name')}</span><span>{lookup(reference?.job_titles, employee.job_title_id, 'name')}</span></div><small>آخرین ویرایش: {employee.interview?.updated_at ? new Date(employee.interview.updated_at).toLocaleDateString('fa-IR') : employee.updated_at ? new Date(employee.updated_at).toLocaleDateString('fa-IR') : '—'}</small></div>
            <div className="row-actions">{employee.interview ? <><Link className="button button-secondary" to={`/employees/${employee.id}/edit`}>{status === 'completed' ? 'ویرایش مصاحبه' : 'ادامه پیش‌نویس'}</Link><button className="icon-button danger-icon" aria-label={`حذف مصاحبه ${employee.full_name}`} onClick={() => setDeletingInterview(employee)}><Trash2 size={17} /></button></> : <button className="button button-secondary" onClick={() => void createInterview(employee)} disabled={creatingInterviewId === employee.id}>{creatingInterviewId === employee.id ? 'در حال ایجاد…' : 'ایجاد مصاحبه'}</button>}<button className="icon-button danger-icon" aria-label={`حذف ${employee.full_name}`} onClick={() => setDeleting(employee)}><Trash2 size={17} /></button></div>
          </article>
        })}
      </section> : <section className="surface-card empty-state"><span className="empty-icon"><Activity size={23} /></span><h3>{query ? 'نتیجه‌ای پیدا نشد' : 'هنوز مصاحبه‌ای ثبت نشده است'}</h3><p>{query ? 'عبارت جستجو را تغییر دهید.' : 'برای ثبت نخستین نیازسنجی، مصاحبه جدید را آغاز کنید.'}</p>{!query && <Link className="button button-primary" to="/employees/new"><Plus size={16} /> شروع مصاحبه</Link>}</section>}
      {total > PAGE_SIZE && <nav className="pagination-bar surface-card" aria-label="صفحه‌های کارکنان"><span>{(offset + 1).toLocaleString('fa-IR')} تا {Math.min(offset + rows.length, total).toLocaleString('fa-IR')} از {total.toLocaleString('fa-IR')}</span><div><button className="button button-secondary" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} disabled={loading || offset === 0}>قبلی</button><button className="button button-secondary" onClick={() => setOffset(offset + PAGE_SIZE)} disabled={loading || offset + PAGE_SIZE >= total}>بعدی</button></div></nav>}
      {deleting && <ConfirmDialog title={`حذف ${deleting.full_name}`} danger confirmLabel="حذف کارمند و پاسخ‌ها" onCancel={() => setDeleting(null)} onConfirm={() => void removeEmployee()}><p>کارمند، مصاحبه و پاسخ‌های وابسته طبق سیاست پایگاه داده حذف می‌شوند. این عملیات را نمی‌توان برگرداند.</p></ConfirmDialog>}
      {deletingInterview && <ConfirmDialog title={`حذف مصاحبه ${deletingInterview.full_name}`} danger confirmLabel="حذف مصاحبه و پاسخ‌ها" onCancel={() => setDeletingInterview(null)} onConfirm={() => void removeInterview()}><p>مصاحبه و پاسخ‌های وابسته حذف می‌شوند، اما پرونده کارمند باقی می‌ماند. بعداً می‌توانید برای همین کارمند مصاحبه تازه ایجاد کنید.</p></ConfirmDialog>}
    </div>
  )
}
