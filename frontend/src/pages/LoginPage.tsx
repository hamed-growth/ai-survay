import { useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, CircleAlert, LockKeyhole, ShieldCheck } from 'lucide-react'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { apiRequest } from '../lib/api'
import { useToast } from '../lib/contexts'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const notify = useToast()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
    setPassword('')
    if (authError || !data.session) {
      setBusy(false)
      setError('ورود انجام نشد. ایمیل، گذرواژه و تنظیمات Supabase را بررسی کنید.')
      return
    }
    try {
      await apiRequest('/api/auth/me', data.session.access_token)
      notify('ورود مدیر با موفقیت انجام شد.')
    } catch (requestError) {
      await supabase.auth.signOut()
      setError(requestError instanceof Error ? requestError.message : 'این حساب دسترسی مدیر ندارد.')
    } finally {
      setBusy(false)
    }
  }

  return (
      <main className="login-screen" dir="rtl">
        <section className="login-card">
          <div className="login-brand"><span className="brand-mark"><Activity size={21} /></span><div><strong>همیار هوش</strong><small>سامانه نیازسنجی هوش مصنوعی کارکنان</small></div></div>
          <div className="login-title"><span className="login-lock"><LockKeyhole size={21} /></span><div><h1>ورود مدیر</h1><p>برای مشاهده اطلاعات، با حساب مدیر مجاز وارد شوید.</p></div></div>
          <form onSubmit={submit} className="form-stack">
            <label className="field-label" htmlFor="login-email">ایمیل مدیر<input id="login-email" className="field-input" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" disabled={!supabaseConfigured || busy} /></label>
            <label className="field-label" htmlFor="login-password">گذرواژه<input id="login-password" className="field-input" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="گذرواژه حساب مدیر" disabled={!supabaseConfigured || busy} /></label>
            {error && <p className="form-alert error" role="alert"><CircleAlert size={16} />{error}</p>}
            {!supabaseConfigured && <p className="form-alert warning"><CircleAlert size={16} />ابتدا متغیرهای عمومی Supabase را در فایل `.env` تنظیم کنید.</p>}
            <button type="submit" className="button button-primary full-button" disabled={!supabaseConfigured || busy}>{busy ? <><span className="spinner small" /> در حال بررسی…</> : 'ورود امن'}</button>
          </form>
          <div className="login-security"><ShieldCheck size={17} /><span>ثبت‌نام عمومی غیرفعال است؛ دسترسی فقط از فهرست مدیران Supabase تأیید می‌شود.</span></div>
        </section>
        <p className="login-footer">اطلاعات کارکنان فقط برای مدیر مجاز قابل مشاهده است.</p>
      </main>
  )
}
