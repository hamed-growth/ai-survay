import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, CircleAlert, Edit3, Plus, Search, ToggleLeft } from 'lucide-react'
import { useAuth, useToast } from '../lib/contexts'
import { apiRequest, getReferenceData, type ReferenceData } from '../lib/api'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SearchableSelect } from '../components/ui/SearchableSelect'

type Resource = keyof ReferenceData
type EditorState = { resource: Resource; row: Record<string, unknown> | null }

const tabs: Array<{ key: Resource; api: string; label: string }> = [
  { key: 'services', api: 'services', label: 'سرویس‌ها' },
  { key: 'features', api: 'features', label: 'قابلیت‌ها' },
  { key: 'plans', api: 'plans', label: 'اشتراک‌ها' },
  { key: 'departments', api: 'departments', label: 'واحدها' },
  { key: 'job_titles', api: 'job-titles', label: 'عنوان شغلی' },
  { key: 'purposes', api: 'purposes', label: 'کاربردها' },
  { key: 'categories', api: 'categories', label: 'دسته‌بندی‌ها' },
]

const fields: Record<Resource, Array<{ key: string; label: string; type?: string; required?: boolean; options?: string[][] }>> = {
  departments: [{ key: 'name', label: 'نام واحد', required: true }],
  job_titles: [{ key: 'name', label: 'عنوان شغلی', required: true }],
  categories: [
    { key: 'slug', label: 'شناسه انگلیسی', required: true }, { key: 'name_fa', label: 'نام فارسی', required: true },
    { key: 'name_en', label: 'نام انگلیسی' }, { key: 'description', label: 'توضیحات' },
    { key: 'sort_order', label: 'ترتیب نمایش', type: 'number' },
  ],
  services: [
    { key: 'slug', label: 'شناسه انگلیسی', required: true },
    { key: 'category_id', label: 'دسته‌بندی', type: 'select', required: true },
    { key: 'name_fa', label: 'نام فارسی', required: true }, { key: 'name_en', label: 'نام انگلیسی', required: true },
    { key: 'logo_url', label: 'نشانی لوگو', type: 'url' }, { key: 'website_url', label: 'وب‌سایت رسمی', type: 'url' },
    { key: 'description', label: 'توضیحات' }, { key: 'features_applicable', label: 'قابلیت‌های مجزا دارد', type: 'checkbox' },
  ],
  features: [
    { key: 'service_id', label: 'سرویس', type: 'select', required: true },
    { key: 'name_fa', label: 'نام قابلیت', required: true }, { key: 'name_en', label: 'نام انگلیسی' },
    { key: 'description', label: 'توضیحات' }, { key: 'source_url', label: 'منبع رسمی', type: 'url' },
  ],
  plans: [
    { key: 'service_id', label: 'سرویس', type: 'select', required: true },
    { key: 'name_fa', label: 'نام اشتراک', required: true }, { key: 'name_en', label: 'نام انگلیسی' },
    { key: 'plan_type', label: 'نوع اشتراک', type: 'select', required: true, options: [['free', 'رایگان'], ['paid', 'پولی'], ['organization', 'سازمانی'], ['education', 'آموزشی'], ['other', 'سایر']] },
    { key: 'price_amount', label: 'قیمت واحد', type: 'number' },
    { key: 'currency', label: 'ارز سه‌حرفی (مانند USD)' },
    { key: 'billing_period', label: 'دوره پرداخت', type: 'select', options: [['monthly', 'ماهانه'], ['annual', 'سالانه'], ['one_time', 'یک‌باره'], ['usage_based', 'مصرف‌محور']] },
    { key: 'comparison_group', label: 'گروه مقایسه' }, { key: 'tier_rank', label: 'ترتیب سطح', type: 'number' },
    { key: 'source_url', label: 'منبع رسمی قیمت/طرح', type: 'url' }, { key: 'price_verified_at', label: 'تاریخ آخرین بررسی قیمت', type: 'date' },
  ],
  purposes: [{ key: 'name_fa', label: 'نام کاربرد', required: true }, { key: 'name_en', label: 'نام انگلیسی' }],
}

export function MasterDataPage() {
  const { session } = useAuth()
  const sessionRef = useRef(session)
  sessionRef.current = session
  const notify = useToast()
  const [reference, setReference] = useState<ReferenceData | null>(null)
  const [selected, setSelected] = useState<Resource>('services')
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [deactivateTarget, setDeactivateTarget] = useState<Record<string, unknown> | null>(null)

  const load = useCallback(async (refresh = false) => {
    const token = sessionRef.current?.accessToken
    if (!token) return
    setLoading(true)
    setError('')
    try { setReference(await getReferenceData(token, refresh)) }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'اطلاعات پایه دریافت نشد.') }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void load() }, [load])

  const selectedTab = tabs.find((tab) => tab.key === selected)!
  const rows = useMemo(() => (reference?.[selected] ?? []).filter((row) => {
    const name = String(row.name_fa ?? row.name ?? '')
    return name.toLocaleLowerCase('fa').includes(search.toLocaleLowerCase('fa'))
  }), [reference, selected, search])

  async function saveRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !editor) return
    const formData = new FormData(event.currentTarget)
    const missingChoice = fields[editor.resource].find((field) => field.type === 'select' && field.required && !formData.get(field.key))
    if (missingChoice) {
      notify(`برای «${missingChoice.label}» یک گزینه انتخاب کنید.`, 'error')
      return
    }
    const payload: Record<string, unknown> = {}
    for (const field of fields[editor.resource]) {
      const value = formData.get(field.key)
      if (field.type === 'checkbox') payload[field.key] = value === 'on'
      else if (value !== null && value !== '') payload[field.key] = field.type === 'number' ? Number(value) : value
      else if (field.type === 'number' || field.key === 'price_amount' || field.key === 'tier_rank') payload[field.key] = null
      else if (editor.row) payload[field.key] = null
    }
    if (editor.row) payload.is_active = formData.get('is_active') === 'on'
    try {
      await apiRequest(`/api/master/${tabs.find((tab) => tab.key === editor.resource)?.api}${editor.row ? `/${editor.row.id}` : ''}`, session.accessToken, {
        method: editor.row ? 'PATCH' : 'POST', body: JSON.stringify(payload),
      })
      setEditor(null)
      notify(editor.row ? 'اطلاعات پایه ویرایش شد.' : 'گزینه جدید ثبت شد.')
      await load(true)
    } catch (saveError) { notify(saveError instanceof Error ? saveError.message : 'ذخیره انجام نشد.', 'error') }
  }

  async function deactivate(row: Record<string, unknown>) {
    setDeactivateTarget(row)
  }

  async function confirmDeactivate() {
    if (!session || !deactivateTarget) return
    try {
      await apiRequest(`/api/master/${selectedTab.api}/${deactivateTarget.id}`, session.accessToken, { method: 'DELETE' })
      setDeactivateTarget(null)
      notify('گزینه غیرفعال شد و پاسخ‌های قبلی حفظ شدند.')
      await load(true)
    } catch (removeError) { notify(removeError instanceof Error ? removeError.message : 'عملیات انجام نشد.', 'error') }
  }

  async function activate(row: Record<string, unknown>) {
    if (!session) return
    try {
      await apiRequest(`/api/master/${selectedTab.api}/${row.id}`, session.accessToken, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: true }),
      })
      notify('گزینه فعال شد.')
      await load(true)
    } catch (activateError) {
      notify(activateError instanceof Error ? activateError.message : 'فعال‌سازی انجام نشد.', 'error')
    }
  }

  function display(row: Record<string, unknown>): string {
    const resourceLabel: Record<Resource, string> = {
      departments: String(row.name ?? ''), job_titles: String(row.name ?? ''),
      categories: String(row.name_fa ?? ''), services: String(row.name_fa ?? ''),
      features: String(row.name_fa ?? ''), plans: String(row.name_fa ?? ''), purposes: String(row.name_fa ?? ''),
    }
    return resourceLabel[selected]
  }

  function description(row: Record<string, unknown>): string {
    if (selected === 'services') return `${String(reference?.categories.find((category) => category.id === row.category_id)?.name_fa ?? 'بدون دسته')} · ${String(row.name_en ?? '')}`
    if (selected === 'features') return String(reference?.services.find((service) => service.id === row.service_id)?.name_fa ?? 'سرویس نامشخص')
    if (selected === 'plans') return `${String(reference?.services.find((service) => service.id === row.service_id)?.name_fa ?? 'سرویس نامشخص')} · ${String(row.plan_type ?? '')}${row.price_amount == null ? ' · قیمت ثبت نشده' : ` · ${String(row.price_amount)} ${String(row.currency ?? '')}`}`
    return String(row.description ?? row.name_en ?? row.slug ?? '')
  }

  return (
    <div className="page-stack" dir="rtl">
      <div className="page-intro-row"><div><p className="eyebrow">کاتالوگ پویا برای فرم مصاحبه</p><h2>سرویس‌ها و اطلاعات پایه</h2><p>غیرفعال‌سازی به‌جای حذف، بنابراین پاسخ‌های ثبت‌شده با برچسب تاریخی باقی می‌مانند.</p></div><button className="button button-primary" onClick={() => setEditor({ resource: selected, row: null })}><Plus size={16} /> افزودن {selectedTab.label}</button></div>
      <section className="surface-card master-tabs" role="tablist" aria-label="گروه اطلاعات پایه">{tabs.map((tab) => <button key={tab.key} role="tab" aria-selected={selected === tab.key} className={selected === tab.key ? 'master-tab active' : 'master-tab'} onClick={() => { setSelected(tab.key); setSearch('') }}>{tab.label}</button>)}</section>
      <section className="surface-card master-content">
        <div className="master-toolbar"><div><h3>{selectedTab.label}</h3><span>{rows.length.toLocaleString('fa-IR')} گزینه</span></div><label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جستجو در این فهرست" /></label></div>
        {error && <div className="form-alert error"><CircleAlert size={16} />{error}</div>}
        {loading ? <div className="skeleton-list"><div className="skeleton-card" /><div className="skeleton-card" /></div> : rows.length ? <div className="master-list">{rows.map((row) => <article className={`master-row ${row.is_active === false ? 'inactive-row' : ''}`} key={String(row.id)}><div className="catalog-avatar">{display(row).trim().slice(0, 1)}</div><div className="catalog-info"><strong>{display(row)}</strong><span>{description(row)}</span>{row.is_active === false && <small className="inactive-label">غیرفعال · پاسخ‌های قبلی حفظ شده‌اند</small>}</div><div className="catalog-actions"><button className="icon-button" aria-label={`ویرایش ${display(row)}`} onClick={() => setEditor({ resource: selected, row })}><Edit3 size={16} /></button>{row.is_active === false ? <button className="icon-button" aria-label={`فعال‌سازی ${display(row)}`} onClick={() => void activate(row)}><Check size={16} /></button> : <button className="icon-button danger-icon" aria-label={`غیرفعال‌سازی ${display(row)}`} onClick={() => void deactivate(row)}><ToggleLeft size={17} /></button>}</div></article>)}</div> : <div className="empty-state compact-empty"><Plus size={21} /><p>گزینه‌ای پیدا نشد.</p><button className="button button-secondary" onClick={() => setEditor({ resource: selected, row: null })}>افزودن گزینه</button></div>}
      </section>
      {editor && <EditorDialog editor={editor} reference={reference} onClose={() => setEditor(null)} onSubmit={saveRecord} />}
      {deactivateTarget && <ConfirmDialog title={`غیرفعال‌سازی ${display(deactivateTarget)}`} danger confirmLabel="غیرفعال‌کردن گزینه" onCancel={() => setDeactivateTarget(null)} onConfirm={() => void confirmDeactivate()}><p>این گزینه برای انتخاب‌های جدید غیرفعال می‌شود، اما پاسخ‌های ثبت‌شده قبلی با همین شناسه محفوظ می‌مانند.</p></ConfirmDialog>}
    </div>
  )
}

function EditorDialog({ editor, reference, onClose, onSubmit }: { editor: EditorState; reference: ReferenceData | null; onClose: () => void; onSubmit: (event: React.FormEvent<HTMLFormElement>) => void }) {
  const tab = tabs.find((item) => item.key === editor.resource)!
  const [selectValues, setSelectValues] = useState<Record<string, string>>(() => Object.fromEntries(fields[editor.resource].filter((field) => field.type === 'select').map((field) => [field.key, String(editor.row?.[field.key] ?? '')])))
  const choices = (key: string) => {
    if (key === 'category_id') return (reference?.categories ?? []).map((row) => [String(row.id), String(row.name_fa)])
    if (key === 'service_id') return (reference?.services ?? []).map((row) => [String(row.id), String(row.name_fa)])
    return []
  }
  return <div className="dialog-backdrop"><section className="editor-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-title"><header><div><h2 id="editor-title">{editor.row ? `ویرایش ${tab.label}` : `افزودن ${tab.label}`}</h2><p>فهرست از پایگاه داده مدیریت می‌شود.</p></div><button className="icon-button" onClick={onClose} aria-label="بستن">×</button></header><form onSubmit={onSubmit}><div className="editor-grid">{fields[editor.resource].map((field) => <label className="field-label" key={field.key}>{field.label}{field.type === 'select' ? <SearchableSelect label={field.label} name={field.key} placeholder="انتخاب کنید" value={selectValues[field.key] ?? ''} options={[[ '', 'انتخاب کنید' ], ...(field.options ?? choices(field.key)).map(([value, name]) => [value, name] as [string, string])]} onChange={(value) => setSelectValues((current) => ({ ...current, [field.key]: value }))} /> : field.type === 'checkbox' ? <input className="field-checkbox" type="checkbox" name={field.key} defaultChecked={Boolean(editor.row?.[field.key] ?? true)} /> : <input className="field-input" type={field.type ?? 'text'} name={field.key} required={field.required} defaultValue={String(editor.row?.[field.key] ?? '')} step={field.type === 'number' ? 'any' : undefined} />}</label>)}</div>{editor.row && <label className="toggle-field"><input name="is_active" type="checkbox" defaultChecked={Boolean(editor.row.is_active)} /> گزینه فعال باشد</label>}<footer><button className="button button-secondary" type="button" onClick={onClose}>انصراف</button><button className="button button-primary" type="submit"><Check size={16} /> ذخیره</button></footer></form></section></div>
}
