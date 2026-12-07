import { useCallback, useEffect, useState } from 'react'
import { Activity, CircleAlert, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth, useBranding, useToast } from '../lib/contexts'
import { apiRequest } from '../lib/api'

type SettingsResponse = { settings: Record<string, { application_name?: string; organization_name?: string; description?: string }>; updated_at: Record<string, string> }

export function SettingsPage() {
  const { session, signOut } = useAuth()
  const { setBranding } = useBranding()
  const notify = useToast()
  const [values, setValues] = useState({ application_name: 'همیار هوش', organization_name: '', description: '' })
  const [updatedAt, setUpdatedAt] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [checking, setChecking] = useState(false)
  const [connection, setConnection] = useState('برای آزمون، اتصال Supabase را دوباره بررسی کنید.')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!session) return
    setLoading(true)
    try {
      const response = await apiRequest<SettingsResponse>('/api/settings', session.accessToken)
      const application = response.settings.application
      if (application) setValues({
        application_name: application.application_name ?? 'همیار هوش',
        organization_name: application.organization_name ?? '',
        description: application.description ?? '',
      })
      setUpdatedAt(response.updated_at.application ?? '')
      setError('')
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : 'تنظیمات دریافت نشد.') }
    finally { setLoading(false) }
  }, [session])
  useEffect(() => { void load() }, [load])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    setSaving(true)
    try {
      const row = await apiRequest<{ updated_at: string }>('/api/settings/application', session.accessToken, { method: 'PUT', body: JSON.stringify(values) })
      setUpdatedAt(row.updated_at)
      setBranding(values)
      notify('تنظیمات سراسری ذخیره شد.')
    } catch (saveError) { notify(saveError instanceof Error ? saveError.message : 'ذخیره تنظیمات انجام نشد.', 'error') }
    finally { setSaving(false) }
  }

  async function checkConnection() {
    if (!session) return
    setChecking(true)
    setConnection('در حال بررسی ورود، مجوز مدیر و RLS…')
    try {
      await apiRequest('/api/supabase/check', session.accessToken)
      setConnection('ورود مدیر، فهرست مجاز و خواندن app_settings با RLS موفق بود.')
      notify('آزمون اتصال Supabase موفق بود.')
    } catch (checkError) {
      const message = checkError instanceof Error ? checkError.message : 'اتصال بررسی نشد.'
      setConnection(message)
      notify(message, 'error')
    } finally { setChecking(false) }
  }

  return (
    <div className="page-stack" dir="rtl">
      <div className="page-intro-row"><div><p className="eyebrow">پیکربندی سراسری برنامه</p><h2>تنظیمات</h2><p>تنظیمات برای کل برنامه اعمال می‌شوند و تغییر‌دهنده در دیتابیس ثبت می‌شود.</p></div><span className="secure-label"><ShieldCheck size={16} /> فقط مدیر</span></div>
      {error && <div className="form-alert error"><CircleAlert size={16} />{error}</div>}
      <div className="settings-layout">
        <section className="surface-card"><div className="section-heading"><div className="section-icon"><Activity size={17} /></div><div><h3>مشخصات سامانه</h3><p>نام برنامه در عنوان مرورگر و نام سازمان در سربرگ مدیریت نمایش داده می‌شود.</p></div></div>{loading ? <div className="skeleton-card" /> : <form className="form-stack" onSubmit={save}><label className="field-label">نام برنامه<input className="field-input" required minLength={2} maxLength={120} value={values.application_name} onChange={(event) => setValues({ ...values, application_name: event.target.value })} /></label><label className="field-label">نام سازمان (اختیاری)<input className="field-input" maxLength={120} value={values.organization_name} onChange={(event) => setValues({ ...values, organization_name: event.target.value })} /></label><label className="field-label">توضیحات کوتاه<textarea className="field-input field-textarea" maxLength={500} value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} /></label><button className="button button-primary align-start" type="submit" disabled={saving}>{saving ? 'در حال ذخیره…' : <><Save size={16} /> ذخیره تغییرات</>}</button>{updatedAt && <small className="input-hint">آخرین ذخیره: {new Date(updatedAt).toLocaleString('fa-IR')}</small>}</form>}</section>
        <aside className="settings-side"><section className="surface-card"><div className="section-heading"><div className="section-icon"><UserRound size={17} /></div><div><h3>حساب مدیر</h3><p>ورود فقط برای مدیرانی که در allowlist هستند.</p></div></div><div className="account-box"><span className="admin-avatar">{session?.email.slice(0, 1).toUpperCase()}</span><div><strong>{session?.email}</strong><small>احراز هویت Supabase</small></div></div><button className="button button-secondary full-button" onClick={() => void signOut()}><LogOut size={15} /> خروج امن</button></section><section className="surface-card"><div className="section-heading"><div className="section-icon"><ShieldCheck size={17} /></div><div><h3>آزمون دسترسی</h3><p>{connection}</p></div></div><button className="button button-secondary full-button" onClick={() => void checkConnection()} disabled={checking}>{checking ? 'در حال بررسی…' : 'آزمون Auth و RLS'}</button></section><section className="privacy-note"><ShieldCheck size={17} /><div><strong>نگهداری داده‌ها</strong><p>سامانه حذف خودکار یا انقضای اطلاعات تعریف نمی‌کند. حذف کارکنان با تأیید مدیر انجام می‌شود.</p></div></section></aside>
      </div>
    </div>
  )
}
