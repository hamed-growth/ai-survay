import { useEffect, useState } from 'react'
import { Activity, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'

export function Phase0RoutingCheck() {
  const [result, setResult] = useState('در حال بررسی ارتباط با API…')
  const [ok, setOk] = useState(false)
  useEffect(() => {
    void fetch('/api/health').then(async (response) => {
      const body = await response.json() as { status?: string }
      const healthy = response.ok && body.status === 'ok'
      setOk(healthy)
      setResult(healthy ? 'مسیر React و API در دسترس هستند.' : 'صفحه باز شد، اما API پاسخ موفق نداد.')
    }).catch(() => setResult('صفحه باز شد، اما API در دسترس نیست.'))
  }, [])
  return <main className="phase-check" dir="rtl"><section className="surface-card"><span className="brand-mark"><Activity size={20} /></span><h1>بررسی مسیر مستقیم</h1><p>{result}</p>{ok && <CheckCircle2 size={20} color="#22845b" />}<Link to="/login" className="button button-secondary">بازگشت به ورود</Link></section></main>
}
