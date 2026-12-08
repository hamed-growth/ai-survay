import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Activity, LayoutDashboard, LogOut, Menu, Moon, Sun, Users, X } from 'lucide-react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { supabase, supabaseConfigured } from './lib/supabase'
import { apiRequest, clearPendingChanges, clearReferenceDataCache, hasPendingChanges } from './lib/api'
import { LoginPage } from './pages/LoginPage'
import { Phase0RoutingCheck } from './pages/Phase0RoutingCheck'
import { AuthContext, BrandingContext, ToastContext, useAuth, useBranding } from './lib/contexts'
import type { AdminSession, AppBranding, ToastKind } from './lib/contexts'
import { ConfirmDialog } from './components/ui/ConfirmDialog'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const EmployeesPage = lazy(() => import('./pages/EmployeesPage').then((module) => ({ default: module.EmployeesPage })))
const InterviewWizard = lazy(() => import('./pages/InterviewWizard').then((module) => ({ default: module.InterviewWizard })))
const MasterDataPage = lazy(() => import('./pages/MasterDataPage').then((module) => ({ default: module.MasterDataPage })))
const DataManagementPage = lazy(() => import('./pages/DataManagementPage').then((module) => ({ default: module.DataManagementPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))

type ToastMessage = { id: number; text: string; kind: ToastKind }
const DEFAULT_BRANDING: AppBranding = {
  application_name: 'همیار هوش',
  organization_name: '',
  description: '',
}

export function App() {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')
  const [branding, setBranding] = useState<AppBranding>(DEFAULT_BRANDING)

  const verifySession = useCallback(async (accessToken: string, email: string) => {
    try {
      const admin = await apiRequest<{ user_id: string; email: string }>('/api/auth/me', accessToken)
      setSession({ accessToken, email: admin.email || email, userId: admin.user_id })
    } catch {
      clearReferenceDataCache()
      setSession(null)
      await supabase?.auth.signOut()
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!session) {
      setBranding(DEFAULT_BRANDING)
      return () => { active = false }
    }
    void apiRequest<{ settings: Record<string, Partial<AppBranding>> }>('/api/settings', session.accessToken)
      .then(({ settings }) => {
        if (active && settings.application) {
          setBranding({ ...DEFAULT_BRANDING, ...settings.application })
        }
      })
      .catch(() => undefined)
    return () => { active = false }
  }, [session?.accessToken])

  useEffect(() => {
    document.title = branding.application_name || DEFAULT_BRANDING.application_name
  }, [branding.application_name])

  useEffect(() => {
    let active = true
    if (!supabaseConfigured || !supabase) {
      setLoading(false)
      return
    }
    // Supabase's INITIAL_SESSION event is the single startup source; racing it
    // against getSession() can send duplicate /api/auth/me requests.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => {
      if (!active) return
      if (current) void verifySession(current.access_token, current.user.email ?? '')
      else {
        clearReferenceDataCache()
        setSession(null)
        setLoading(false)
      }
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [verifySession])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current, { id, text, kind }])
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4200)
  }, [])

  const finishSignOut = useCallback(async () => {
    setConfirmSignOut(false)
    clearPendingChanges()
    clearReferenceDataCache()
    await supabase?.auth.signOut()
    setSession(null)
  }, [])
  const signOut = useCallback(async () => {
    if (hasPendingChanges()) {
      setConfirmSignOut(true)
      return
    }
    await finishSignOut()
  }, [finishSignOut])

  const authValue = useMemo(() => ({ session, loading, signOut }), [session, loading, signOut])
  return (
    <BrandingContext.Provider value={{ branding, setBranding }}>
      <AuthContext.Provider value={authValue}>
        <ToastContext.Provider value={notify}>
        <Routes>
          <Route path="/login" element={session ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/phase0/routing-check" element={<Phase0RoutingCheck />} />
          <Route path="/*" element={
            loading ? <LoadingScreen /> : session ? <ProtectedApp dark={dark} setDark={setDark} /> : <Navigate to="/login" replace />
          } />
        </Routes>
        <div className="toast-stack" aria-live="polite" aria-atomic="false">
          {toasts.map((toast) => <div className={`toast toast-${toast.kind}`} key={toast.id}>{toast.text}</div>)}
        </div>
        {confirmSignOut && <ConfirmDialog title="خروج با تغییرات همگام‌نشده" danger confirmLabel="پاک‌کردن صف و خروج" onCancel={() => setConfirmSignOut(false)} onConfirm={() => void finishSignOut()}><p>تغییرات صف محلی ذخیره نشده‌اند. اگر ادامه دهید، صف این مرورگر پاک می‌شود.</p></ConfirmDialog>}
        </ToastContext.Provider>
      </AuthContext.Provider>
    </BrandingContext.Provider>
  )
}
function LoadingScreen() {
  return <main className="loading-screen" dir="rtl"><span className="spinner" /><p>در حال بررسی نشست مدیر…</p></main>
}

function ProtectedApp({ dark, setDark }: { dark: boolean; setDark: (value: boolean) => void }) {
  return (
    <AppShell dark={dark} setDark={setDark}>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/employees" element={<EmployeesPage />} />
          <Route path="/employees/new" element={<InterviewWizard />} />
          <Route path="/employees/:employeeId/edit" element={<InterviewWizard />} />
          <Route path="/master-data" element={<MasterDataPage />} />
          <Route path="/data" element={<DataManagementPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/reports" element={<DashboardPage reportsMode />} />
          <Route path="*" element={<main className="page"><h1>این صفحه پیدا نشد</h1><Link to="/">بازگشت به داشبورد</Link></main>} />
        </Routes>
      </Suspense>
    </AppShell>
  )
}

function PageLoading() {
  return <div className="page-loading" role="status" aria-live="polite"><span className="spinner" /><span>در حال بارگذاری صفحه…</span></div>
}

const navigation = [
  { to: '/', label: 'داشبورد', icon: LayoutDashboard, end: true },
  { to: '/employees', label: 'کارکنان و مصاحبه‌ها', icon: Users, end: false },
  { to: '/master-data', label: 'سرویس‌ها و اطلاعات پایه', icon: Activity, end: false },
]

function AppShell({ children, dark, setDark }: { children: ReactNode; dark: boolean; setDark: (value: boolean) => void }) {
  const { session, signOut } = useAuth()
  const { branding } = useBranding()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const pageTitle = navigation.find((item) => item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))?.label
    ?? (location.pathname.startsWith('/data') ? 'خروجی و پشتیبان‌گیری' : location.pathname.startsWith('/settings') ? 'تنظیمات' : 'گزارش‌ها')

  return (
    <div className="app-shell" dir="rtl">
      {menuOpen && <button className="mobile-scrim" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand"><span className="brand-mark"><Activity size={20} /></span><div><strong>{branding.application_name}</strong><small>{branding.organization_name || 'نیازسنجی سازمانی'}</small></div><button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="بستن منو"><X size={17} /></button></div>
        <p className="nav-caption">مدیریت</p>
        <nav className="side-nav" aria-label="منوی اصلی">
          {navigation.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)}><Icon size={18} /><span>{label}</span></NavLink>)}
          <NavLink to="/reports" onClick={() => setMenuOpen(false)}><Activity size={18} /><span>تحلیل و گزارش</span></NavLink>
        </nav>
        <p className="nav-caption nav-caption-spaced">داده‌ها</p>
        <nav className="side-nav">
          <NavLink to="/data" onClick={() => setMenuOpen(false)}><Users size={18} /><span>Excel و پشتیبان</span></NavLink>
          <NavLink to="/settings" onClick={() => setMenuOpen(false)}><Activity size={18} /><span>تنظیمات برنامه</span></NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="admin-avatar">{session?.email?.slice(0, 1).toUpperCase() ?? 'م'}</div>
          <div className="admin-meta"><strong>مدیر سامانه</strong><span>{session?.email}</span></div>
          <button className="icon-button" onClick={() => void signOut()} aria-label="خروج از حساب"><LogOut size={17} /></button>
        </div>
      </aside>
      <div className="main-column">
        <header className="app-header">
          <button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="بازکردن منو"><Menu size={19} /></button>
          <div><p className="breadcrumb">سامانه نیازسنجی <span>/</span> {pageTitle}</p><h1>{pageTitle}</h1></div>
          <button className="icon-button theme-toggle" type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'حالت روشن' : 'حالت تاریک'}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  )
}
