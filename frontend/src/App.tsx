import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Activity, ArrowDownToLine, Check, CircleAlert, Cloud, Moon, ShieldCheck, Sun, Wifi } from 'lucide-react'
import { Link, Route, Routes } from 'react-router-dom'
import { apiFetch, supabase, supabaseConfigured } from './lib/supabase'

type Health = 'checking' | 'online' | 'offline'
type SessionState = { accessToken: string; email: string }

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Phase0Dashboard />} />
      <Route path="/phase0/routing-check" element={<RoutingCheck />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

function Phase0Dashboard() {
  const [health, setHealth] = useState<Health>('checking')
  const [healthMessage, setHealthMessage] = useState('در حال بررسی ارتباط با API')
  const [session, setSession] = useState<SessionState | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [dbMessage, setDbMessage] = useState('برای آزمون اتصال، ابتدا با مدیر مجاز وارد شوید.')
  const [exportMessage, setExportMessage] = useState('')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')

  async function checkApi() {
    setHealth('checking')
    setHealthMessage('در حال بررسی ارتباط با API')
    try {
      const response = await apiFetch('/api/health')
      if (!response.ok) throw new Error('API پاسخ موفق نداد')
      const body = (await response.json()) as { status?: string }
      setHealth(body.status === 'ok' ? 'online' : 'offline')
      setHealthMessage(body.status === 'ok' ? 'FastAPI پاسخ می‌دهد' : 'پاسخ API قابل تشخیص نیست')
    } catch {
      setHealth('offline')
      setHealthMessage('API در دسترس نیست؛ Backend را اجرا کنید یا تنظیم Vercel را بررسی کنید.')
    }
  }

  useEffect(() => {
    void checkApi()
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => {
      const current = data.session
      if (current) setSession({ accessToken: current.access_token, email: current.user.email ?? '' })
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => {
      setSession(current ? { accessToken: current.access_token, email: current.user.email ?? '' } : null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    if (!session) return
    void apiFetch('/api/supabase/check', session.accessToken)
      .then(async (response) => {
        const body = (await response.json()) as { message?: string; ok?: boolean }
        setDbMessage(response.ok ? 'احراز هویت مدیر و خواندن app_settings موفق بود.' : body.message ?? 'بررسی Supabase ناموفق بود.')
      })
      .catch(() => setDbMessage('اتصال به Supabase برقرار نشد.'))
  }, [session])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setAuthBusy(true)
    setAuthMessage('')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    setAuthBusy(false)
    setPassword('')
    if (error || !data.session) {
      setAuthMessage('ورود انجام نشد. اطلاعات مدیر یا تنظیم Supabase را بررسی کنید.')
      return
    }
    setSession({ accessToken: data.session.access_token, email: data.user.email ?? email })
    const verify = await apiFetch('/api/auth/me', data.session.access_token)
    if (!verify.ok) {
      await supabase.auth.signOut()
      setSession(null)
      setAuthMessage(verify.status === 403 ? 'این حساب در فهرست مدیران مجاز نیست.' : 'Backend نتوانست نشست مدیر را تأیید کند.')
      return
    }
    setAuthMessage('ورود مدیر و بررسی API موفق بود.')
  }

  async function signOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setDbMessage('برای آزمون اتصال، ابتدا با مدیر مجاز وارد شوید.')
  }

  async function downloadExcel() {
    setExportMessage('در حال ساخت فایل آزمایشی…')
    try {
      const response = await apiFetch('/api/phase0/sample.xlsx')
      if (!response.ok) throw new Error('دانلود ناموفق بود')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'phase0-sample.xlsx'
      anchor.click()
      URL.revokeObjectURL(url)
      setExportMessage('فایل آزمایشی دریافت شد؛ شامل داده فرضی است.')
    } catch {
      setExportMessage('دانلود انجام نشد. وضعیت API را بررسی کنید.')
    }
  }

  return (
    <main className="min-h-screen px-4 py-5 sm:px-7 sm:py-8">
      <div className="mx-auto max-w-5xl">
        <header className="topbar">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true"><Activity size={21} /></div>
            <div>
              <p className="eyebrow">سامانه داخلی · نسخه آزمایشی</p>
              <h1>نیازسنجی هوش مصنوعی</h1>
            </div>
          </div>
          <button className="icon-button" type="button" onClick={() => setDark((value) => !value)} aria-label={dark ? 'فعال‌کردن حالت روشن' : 'فعال‌کردن حالت تاریک'}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>

        <section className="hero-panel">
          <div className="hero-copy">
            <span className="phase-chip"><span className="pulse-dot" /> Phase 0 · بررسی استقرار</span>
            <h2>محیط پایه آماده بررسی است</h2>
            <p>این نمونه برای آزمایش مسیرهای Frontend، FastAPI، Supabase و Excel ساخته شده است. داده‌های این مرحله فرضی هستند.</p>
          </div>
          <div className="hero-icon" aria-hidden="true"><Cloud size={29} /></div>
        </section>

        <section className="status-grid" aria-label="وضعیت اجزای سامانه">
          <StatusCard title="Frontend" state="online" detail="React · TypeScript · Vite" icon={<Check size={18} />} />
          <StatusCard title="FastAPI" state={health} detail={healthMessage} icon={<Activity size={18} />} />
          <StatusCard title="Supabase" state={supabaseConfigured ? (session ? 'online' : 'pending') : 'offline'} detail={supabaseConfigured ? (session ? dbMessage : 'پس از ورود مدیر، Auth و RLS بررسی می‌شوند.') : 'کلیدهای عمومی در .env تنظیم نشده‌اند.'} icon={<ShieldCheck size={18} />} />
        </section>

        <div className="content-grid">
          <section className="surface-card">
            <div className="section-heading">
              <div className="section-icon"><Wifi size={18} /></div>
              <div><h3>آزمون ارتباط و احراز هویت</h3><p>ثبت‌نام عمومی وجود ندارد؛ فقط مدیر مجاز وارد می‌شود.</p></div>
            </div>
            {session ? (
              <div className="signed-in-box">
                <div className="success-icon"><Check size={18} /></div>
                <div className="signed-in-copy"><strong>نشست مدیر فعال است</strong><span>{session.email}</span></div>
                <button className="button button-secondary" onClick={() => void signOut()}>خروج</button>
              </div>
            ) : (
              <form className="login-form" onSubmit={signIn}>
                <label>ایمیل مدیر<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" required disabled={!supabaseConfigured} /></label>
                <label>گذرواژه<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••••" required disabled={!supabaseConfigured} /></label>
                <button className="button button-primary" type="submit" disabled={!supabaseConfigured || authBusy}>{authBusy ? 'در حال بررسی…' : 'ورود و بررسی دسترسی'}</button>
                {!supabaseConfigured && <p className="inline-note"><CircleAlert size={15} /> متغیرهای `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY` را تنظیم کنید.</p>}
                {authMessage && <p className="inline-note" role="status">{authMessage}</p>}
              </form>
            )}
            {session && <p className="inline-note" role="status">{dbMessage}</p>}
          </section>

          <section className="surface-card export-card">
            <div className="section-heading">
              <div className="section-icon purple"><ArrowDownToLine size={18} /></div>
              <div><h3>آزمون خروجی Excel</h3><p>ساخت فایل در حافظه و دانلود مستقیم</p></div>
            </div>
            <div className="export-preview"><span className="file-badge">XLSX</span><div><strong>گزارش آزمایشی</strong><span>یک Sheet راست‌چین · داده کاملاً فرضی</span></div></div>
            <button className="button button-secondary full-button" onClick={() => void downloadExcel()}><ArrowDownToLine size={17} /> دریافت فایل Excel</button>
            {exportMessage && <p className="inline-note" role="status">{exportMessage}</p>}
          </section>
        </div>

        <footer className="page-footer"><span>ذخیره‌سازی دائمی در این نمونه فعال نیست.</span><div className="footer-actions"><Link className="text-button" to="/phase0/routing-check">آزمون مسیر مستقیم</Link><button className="text-button" onClick={() => void checkApi()}>بررسی دوباره API</button></div></footer>
      </div>
    </main>
  )
}

function StatusCard({ title, state, detail, icon }: { title: string; state: Health | 'pending'; detail: string; icon: ReactNode }) {
  const label = state === 'online' ? 'در دسترس' : state === 'checking' ? 'در حال بررسی' : state === 'pending' ? 'در انتظار ورود' : 'نیازمند تنظیم'
  return (
    <article className="status-card">
      <div className={`status-symbol ${state}`}>{icon}</div>
      <div className="status-content"><div className="status-title-row"><strong>{title}</strong><span className={`status-pill ${state}`}>{label}</span></div><p>{detail}</p></div>
    </article>
  )
}

function RoutingCheck() {
  const [message, setMessage] = useState('در حال بررسی مسیر API')
  const [ok, setOk] = useState(false)
  useEffect(() => {
    void apiFetch('/api/health')
      .then(async (response) => {
        const body = (await response.json()) as { status?: string }
        setOk(response.ok && body.status === 'ok')
        setMessage(response.ok ? `مسیر React مستقیم بارگذاری شد؛ API پاسخ ${body.status ?? 'نامشخص'} داد.` : 'صفحه React در دسترس است، اما API پاسخ موفق نداد.')
      })
      .catch(() => {
        setOk(false)
        setMessage('صفحه React باز شد، اما API در دسترس نیست.')
      })
  }, [])
  return (
    <main className="min-h-screen px-4 py-5 sm:px-7 sm:py-8">
      <div className="mx-auto max-w-3xl">
        <header className="topbar"><div className="brand-lockup"><div className="brand-mark"><Activity size={21} /></div><div><p className="eyebrow">Phase 0 · بررسی Routing</p><h1>آزمون مسیر مستقیم</h1></div></div><Link className="button button-secondary" to="/">بازگشت</Link></header>
        <section className="surface-card route-check-card" aria-live="polite">
          <div className={`status-symbol ${ok ? 'online' : 'checking'}`}><Activity size={20} /></div>
          <div><h2>Frontend Routing</h2><p>{message}</p><small>این نشانی را مستقیم باز کنید و صفحه را Refresh کنید تا fallback میزبان بررسی شود.</small></div>
        </section>
      </div>
    </main>
  )
}

function NotFound() {
  return <main className="min-h-screen px-4 py-12 text-center"><h1>این صفحه پیدا نشد</h1><Link className="button button-primary mt-5" to="/">بازگشت به سامانه</Link></main>
}
