import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, ArrowDownToLine, CircleAlert, RefreshCw, Users, UserRoundCheck, UserRoundX, WandSparkles } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { useAuth, useToast } from '../lib/contexts'
import { SearchableSelect } from '../components/ui/SearchableSelect'
import { apiRequest, getReferenceData, type ReferenceData } from '../lib/api'

type DashboardReport = {
  filters: Record<string, unknown>
  kpis: Record<string, number | null>
  charts: Record<string, Array<Record<string, string | number>>>
  purchase_requirements: Array<Record<string, string | number | null>>
  meta: Record<string, number | boolean>
}

const colors = ['#6558e9', '#1b9a78', '#e3a333', '#e26976', '#4b8ac4', '#9566bf', '#3696a0']
const formatNumber = new Intl.NumberFormat('fa-IR')
const usageLabels: Record<string, string> = {
  work_only: 'کاملاً کاری', mostly_work: 'بیشتر کاری', equal_work_personal: 'کاری و شخصی',
  mostly_personal: 'بیشتر شخصی', personal_only: 'کاملاً شخصی', not_using: 'استفاده نمی‌کند',
}
const decisionLabels: Record<string, string> = {
  new_purchase: 'خرید جدید', upgrade: 'ارتقا', keep: 'حفظ اشتراک فعلی',
  free_sufficient: 'کفایت نسخه رایگان', no_need: 'بدون نیاز خرید', unknown: 'نامشخص',
}

const emptyReference: ReferenceData = {
  departments: [], job_titles: [], categories: [], services: [], features: [], plans: [], purposes: [],
}

export function DashboardPage({ reportsMode = false }: { reportsMode?: boolean }) {
  const { session } = useAuth()
  const sessionRef = useRef(session)
  sessionRef.current = session
  const notify = useToast()
  const [reference, setReference] = useState<ReferenceData>(emptyReference)
  const [report, setReport] = useState<DashboardReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({
    department_id: '', job_title_id: '', service_id: '', usage_type: '', current_plan_id: '',
    requested_plan_id: '', status: '', date_from: '', date_to: '', q: '',
  })
  const [applied, setApplied] = useState(filters)

  const query = useMemo(() => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(applied)) if (value) params.set(key, value)
    return params.toString()
  }, [applied])

  const load = useCallback(async () => {
    const token = sessionRef.current?.accessToken
    if (!token) return
    setLoading(true)
    setError('')
    try {
      const [data, refs] = await Promise.all([
        apiRequest<DashboardReport>(`/api/dashboard${query ? `?${query}` : ''}`, token),
        getReferenceData(token),
      ])
      setReport(data)
      setReference(refs)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'گزارش دریافت نشد.')
    } finally { setLoading(false) }
  }, [query])

  useEffect(() => { void load() }, [load])

  async function downloadFilteredExcel() {
    if (!session) return
    try {
      const response = await fetch(`/api/exports/excel${query ? `?${query}` : ''}`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      })
      if (!response.ok) throw new Error('تهیه Excel انجام نشد.')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `گزارش-نیازسنجی-${new Date().toISOString().slice(0, 10)}.xlsx`
      link.click()
      URL.revokeObjectURL(url)
      notify('Excel فیلترشده دریافت شد.')
    } catch (exportError) {
      notify(exportError instanceof Error ? exportError.message : 'دانلود ناموفق بود.', 'error')
    }
  }

  const kpis = report?.kpis ?? {}
  const chart = report?.charts ?? {}
  const value = (key: string) => kpis[key] == null ? '—' : formatNumber.format(kpis[key] ?? 0)
  const active = (rows: Array<Record<string, unknown>>) => rows.filter((row) => row.is_active !== false)
  const currentPlanName = (id: string) => {
    const plan = reference.plans.find((row) => row.id === id)
    return String(reference.services.find((row) => row.id === plan?.service_id)?.name_fa ?? '')
  }

  return (
    <div className="page-stack" dir="rtl">
      <div className="page-intro-row">
        <div><p className="eyebrow">نمای زنده از مصاحبه‌های ذخیره‌شده</p><h2>{reportsMode ? 'تحلیل و گزارش' : 'خلاصه وضعیت'}</h2><p>مصاحبه‌های ناقص در محاسبه درخواست‌های خرید وارد نمی‌شوند.</p></div>
        <div className="intro-actions"><button className="button button-secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={16} className={loading ? 'spin-icon' : ''} /> تازه‌سازی</button><button className="button button-primary" onClick={() => void downloadFilteredExcel()}><ArrowDownToLine size={16} /> Excel فیلترشده</button></div>
      </div>

      <section className="surface-card filter-card">
        <div className="section-heading compact-heading"><div className="section-icon"><Activity size={17} /></div><div><h3>فیلتر گزارش</h3><p>روی آمار و نمودارها اعمال می‌شود.</p></div></div>
        <div className="filter-grid">
          <label className="field-label">جستجوی کارمند<input className="field-input" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} placeholder="نام و نام خانوادگی" /></label>
          <SelectFilter label="واحد سازمانی" value={filters.department_id} onChange={(value) => setFilters({ ...filters, department_id: value })} options={active(reference.departments).map((r) => [String(r.id), String(r.name)])} />
          <SelectFilter label="عنوان شغلی" value={filters.job_title_id} onChange={(value) => setFilters({ ...filters, job_title_id: value })} options={active(reference.job_titles).map((r) => [String(r.id), String(r.name)])} />
          <SelectFilter label="سرویس" value={filters.service_id} onChange={(value) => setFilters({ ...filters, service_id: value })} options={active(reference.services).map((r) => [String(r.id), String(r.name_fa)])} />
          <SelectFilter label="نوع استفاده" value={filters.usage_type} onChange={(value) => setFilters({ ...filters, usage_type: value })} options={Object.entries(usageLabels).map(([id, name]) => [id, name])} />
          <SelectFilter label="اشتراک فعلی" value={filters.current_plan_id} onChange={(value) => setFilters({ ...filters, current_plan_id: value })} options={active(reference.plans).map((r) => [String(r.id), `${String(r.name_fa)} · ${currentPlanName(String(r.id))}`])} />
          <SelectFilter label="اشتراک موردنیاز" value={filters.requested_plan_id} onChange={(value) => setFilters({ ...filters, requested_plan_id: value })} options={active(reference.plans).map((r) => [String(r.id), String(r.name_fa)])} />
          <SelectFilter label="وضعیت مصاحبه" value={filters.status} onChange={(value) => setFilters({ ...filters, status: value })} options={[["completed", "تکمیل‌شده"], ["draft", "پیش‌نویس"]]} />
          <label className="field-label">از تاریخ<input className="field-input" type="date" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} /></label>
          <label className="field-label">تا تاریخ<input className="field-input" type="date" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} /></label>
        </div>
        <div className="filter-actions"><button className="button button-primary" onClick={() => setApplied(filters)}>اعمال فیلترها</button><button className="button button-ghost" onClick={() => { const clean = { department_id: '', job_title_id: '', service_id: '', usage_type: '', current_plan_id: '', requested_plan_id: '', status: '', date_from: '', date_to: '', q: '' }; setFilters(clean); setApplied(clean) }}>پاک‌کردن فیلتر</button></div>
      </section>

      {error && <div className="form-alert error"><CircleAlert size={17} />{error}<button className="text-button" onClick={() => void load()}>تلاش دوباره</button></div>}
      {loading && !report ? <div className="skeleton-grid">{Array.from({ length: 6 }, (_, index) => <div className="skeleton-card" key={index} />)}</div> : null}
      {report && <>
        <section className="kpi-grid" aria-label="شاخص‌های کلیدی">
          <KpiCard icon={<Users size={18} />} label="کارکنان ثبت‌شده" value={value('unique_employees')} tint="violet" />
          <KpiCard icon={<UserRoundCheck size={18} />} label="مصاحبه تکمیل‌شده" value={value('completed_interviews')} tint="green" />
          <KpiCard icon={<Activity size={18} />} label="مصاحبه نیمه‌تمام" value={value('incomplete_interviews')} tint="amber" />
          <KpiCard icon={<WandSparkles size={18} />} label="کارکنان استفاده‌کننده" value={value('current_users')} tint="blue" />
          <KpiCard icon={<UserRoundX size={18} />} label="کارکنان بدون استفاده فعلی" value={value('non_user_employees')} tint="rose" />
          <KpiCard icon={<Activity size={18} />} label="کل سرویس‌های انتخاب‌شده" value={value('service_selections')} tint="violet" />
          <KpiCard icon={<WandSparkles size={18} />} label="سرویس‌های استفاده‌شده" value={value('services_in_use')} tint="blue" />
          <KpiCard icon={<WandSparkles size={18} />} label="سرویس‌های دارای نیاز آینده" value={value('future_need_services')} tint="blue" />
          <KpiCard icon={<Users size={18} />} label="واحدهای سازمانی بررسی‌شده" value={value('departments_surveyed')} tint="green" />
          <KpiCard icon={<Users size={18} />} label="متقاضیان اشتراک پولی" value={value('paid_applicants')} tint="amber" />
          <KpiCard icon={<Activity size={18} />} label="درخواست خرید یا ارتقا" value={value('purchase_or_upgrade_requests')} tint="green" />
          <KpiCard icon={<Users size={18} />} label="اشتراک شخصی نیازمند تأمین شرکت" value={value('personal_subscriptions_needing_company_funding')} tint="rose" />
        </section>
        <p className="metric-note">درصد متقاضیان اشتراک پولی: {kpis.paid_applicant_percent == null ? 'داده کافی نیست' : `${formatNumber.format(Number(kpis.paid_applicant_percent.toFixed(1)))}٪`} از {value('paid_applicant_percent_denominator')} مصاحبه تکمیل‌شده در مجموعه فیلترشده.</p>

        <section className="chart-grid">
          <ChartCard title="سرویس‌های پرکاربرد" description="تعداد کارکنان یکتای استفاده‌کننده؛ پیش‌نویس‌ها خارج از آمارند."><HorizontalBars data={chart.service_users ?? []} /></ChartCard>
          <ChartCard title="نوع استفاده کاری و شخصی" description="ترکیب پاسخ‌های سرویس‌ها؛ عدم استفاده جدا نمایش داده شده است."><Donut data={(chart.usage_types ?? []).map((row) => ({ ...row, name: usageLabels[String(row.id)] ?? String(row.name ?? '') }))} /></ChartCard>
          <ChartCard title="اشتراک‌های فعلی" description="تعداد انتخاب‌های فعلی در مصاحبه‌های تکمیل‌شده."><HorizontalBars data={chart.current_plans ?? []} /></ChartCard>
          <ChartCard title="اشتراک‌های موردنیاز" description="تعداد متقاضیان هر طرح؛ تعداد افراد از تعداد درخواست‌ها جداست."><HorizontalBars data={(chart.requested_plans ?? []).map((row) => ({ ...row, name: `${row.name} · ${reference.services.find((service) => service.id === reference.plans.find((plan) => plan.id === row.id)?.service_id)?.name_fa ?? ''}` }))} /></ChartCard>
          <ChartCard title="کاربردهای هوش مصنوعی" description="کاربردهای ثبت‌شده در مصاحبه‌ها، بدون تفکیک زمانی."><HorizontalBars data={chart.usage_purposes ?? []} /></ChartCard>
          <ChartCard title="قابلیت‌های مورد استفاده" description="قابلیت‌ها به تفکیک سرویس نمایش داده می‌شوند."><HorizontalBars data={(chart.features ?? []).map((row) => ({ ...row, name: `${row.service} · ${row.name}` }))} /></ChartCard>
          <ChartCard title="نیاز واحدهای سازمانی" description="تعداد کارکنان دارای نیاز آینده به هر سرویس."><HorizontalBars data={(chart.department_needs ?? []).map((row) => ({ ...row, name: `${row.department} · ${row.service}` }))} /></ChartCard>
          <ChartCard title="مقایسه وضعیت اشتراک" description="خرید، ارتقا، حفظ اشتراک و کفایت نسخه رایگان."><Donut data={(chart.purchase_decisions ?? []).map((row) => ({ ...row, name: decisionLabels[String(row.id)] ?? String(row.name ?? '') }))} /></ChartCard>
          <ChartCard title="پیشرفت جمع‌آوری اطلاعات" description="تعداد مصاحبه‌های تکمیل‌شده بر اساس روز ثبت."><ProgressLine data={chart.collection_progress ?? []} /></ChartCard>
        </section>

        <section className="surface-card table-card">
          <div className="section-heading"><div className="section-icon"><Activity size={17} /></div><div><h3>درخواست خرید و برآورد هزینه</h3><p>قیمت نامشخص صفر فرض نشده و ارزهای متفاوت با هم جمع نمی‌شوند.</p></div></div>
          <ResponsiveTable rows={report.purchase_requirements} />
          <div className="table-footnote">{Number(report.meta.purchase_price_unknown ?? 0) > 0 ? `${formatNumber.format(Number(report.meta.purchase_price_unknown))} طرح قیمت ثبت‌شده ندارند.` : 'برای طرح‌های دارای قیمت، برآورد به تفکیک ارز ارائه می‌شود.'} <Link to="/master-data">ویرایش قیمت طرح‌ها</Link></div>
        </section>
      </>}
    </div>
  )
}

function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (value: string) => void }) {
  return <label className="field-label">{label}<SearchableSelect label={label} placeholder="همه" value={value} options={[[ '', 'همه' ], ...options.map(([id, name]) => [id, name] as [string, string])]} onChange={onChange} /></label>
}

function KpiCard({ icon, label, value, tint }: { icon: React.ReactNode; label: string; value: string; tint: string }) {
  return <article className="kpi-card"><span className={`kpi-icon ${tint}`}>{icon}</span><div><span className="kpi-label">{label}</span><strong>{value}</strong></div></article>
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <section className="surface-card chart-card"><div className="chart-heading"><h3>{title}</h3><p>{description}</p></div>{children}</section>
}

function HorizontalBars({ data }: { data: Array<Record<string, string | number>> }) {
  if (!data.length) return <ChartEmpty />
  const chartRows = data.slice(0, 12)
  return <ResponsiveContainer width="100%" height={Math.max(230, chartRows.length * 38)}><BarChart data={chartRows} layout="vertical" margin={{ top: 5, right: 12, left: 8, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--line)" /><XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><YAxis type="category" dataKey="name" width={122} tick={{ fill: 'var(--text)', fontSize: 10 }} interval={0} /><Tooltip formatter={(value) => formatNumber.format(Number(value))} contentStyle={{ direction: 'rtl', borderRadius: 10 }} /><Bar dataKey="count" fill={colors[0]} radius={[0, 6, 6, 0]} maxBarSize={20} /></BarChart></ResponsiveContainer>
}

function Donut({ data }: { data: Array<Record<string, string | number>> }) {
  if (!data.length) return <ChartEmpty />
  return <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={data} dataKey="count" nameKey="name" cx="50%" cy="46%" innerRadius={56} outerRadius={88} paddingAngle={3} labelLine={false}>{data.map((_, index) => <Cell key={index} fill={colors[index % colors.length]} />)}</Pie><Tooltip formatter={(value) => formatNumber.format(Number(value))} contentStyle={{ direction: 'rtl', borderRadius: 10 }} /><Legend verticalAlign="bottom" height={44} wrapperStyle={{ fontSize: 10, direction: 'rtl' }} /></PieChart></ResponsiveContainer>
}

function ProgressLine({ data }: { data: Array<Record<string, string | number>> }) {
  if (!data.length) return <ChartEmpty />
  return <ResponsiveContainer width="100%" height={260}><LineChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--line)" /><XAxis dataKey="date" tick={{ fill: 'var(--muted)', fontSize: 10 }} /><YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} /><Tooltip formatter={(value) => formatNumber.format(Number(value))} contentStyle={{ direction: 'rtl', borderRadius: 10 }} /><Line type="monotone" dataKey="count" stroke={colors[1]} strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer>
}

function ChartEmpty() {
  return <div className="chart-empty"><Activity size={20} /><span>برای نمایش نمودار، ابتدا مصاحبه‌ها را ثبت کنید.</span></div>
}

function ResponsiveTable({ rows }: { rows: Array<Record<string, string | number | null>> }) {
  if (!rows.length) return <div className="empty-state compact-empty"><Activity size={19} /><p>در این بازه درخواست خریدی ثبت نشده است.</p></div>
  return <div className="responsive-table"><table><thead><tr><th>سرویس و طرح</th><th>متقاضی</th><th>خرید جدید</th><th>ارتقا</th><th>قیمت واحد</th><th>برآورد ماهانه</th><th>برآورد سالانه</th></tr></thead><tbody>{rows.map((row) => <tr key={String(row.plan_id)}><td><strong>{row.service}</strong><small>{row.plan}</small></td><td>{formatNumber.format(Number(row.applicants))}</td><td>{formatNumber.format(Number(row.new_purchase_requests))}</td><td>{formatNumber.format(Number(row.upgrade_requests))}</td><td>{row.price_amount == null ? 'قیمت ثبت نشده' : `${formatNumber.format(Number(row.price_amount))} ${row.currency ?? ''}`}</td><td>{row.estimated_monthly == null ? '—' : `${formatNumber.format(Number(row.estimated_monthly))} ${row.currency ?? ''}`}</td><td>{row.estimated_annual == null ? '—' : `${formatNumber.format(Number(row.estimated_annual))} ${row.currency ?? ''}`}</td></tr>)}</tbody></table></div>
}
