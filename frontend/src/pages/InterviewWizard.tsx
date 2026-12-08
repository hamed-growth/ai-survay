import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Activity, Check, ChevronLeft, ChevronRight, CircleAlert, Cloud, Plus, Save, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { SearchableSelect } from '../components/ui/SearchableSelect'
import { useAuth, useToast } from '../lib/contexts'
import { apiRequest, getReferenceData, queueKey, type ReferenceData } from '../lib/api'

type FeatureChoice = { feature_id: string; intent: 'used' | 'needed' }
type PurposeChoice = { purpose_id: string; intent: 'used' | 'needed' }
type ServiceDraft = {
  service_id: string
  usage_type: string | null
  future_need_status: string | null
  current_feature_status: string | null
  future_feature_status: string | null
  current_plan_status: string | null
  current_plan_id: string | null
  current_plan_other: string | null
  current_plan_payer: string | null
  company_funding_request: string | null
  requested_plan_status: string | null
  requested_plan_id: string | null
  requested_plan_other: string | null
  features: FeatureChoice[]
  purposes: PurposeChoice[]
}
type Draft = {
  employee: { full_name: string; department_id: string | null; job_title_id: string | null }
  confirmed_no_ai_need: boolean
  services: ServiceDraft[]
}
type SaveQueueItem = { draft: Draft; expected_version: number; status: 'draft' | 'completed' }
type Option = [string, string, boolean?]
type InterviewResponse = Record<string, unknown> & {
  version: number
  status: 'draft' | 'completed'
  confirmed_no_ai_need: boolean
  interview_ai_services: Array<Record<string, unknown>>
}

const steps = ['مشخصات فردی', 'انتخاب سرویس', 'قابلیت و کاربرد', 'استفاده و اشتراک', 'بازبینی']
const useOptions: Option[] = [
  ['work_only', 'کاملاً کاری و مربوط به شرکت'], ['mostly_work', 'بیشتر کاری، کمتر شخصی'],
  ['equal_work_personal', 'کاری و شخصی به یک اندازه'], ['mostly_personal', 'بیشتر شخصی، کمتر کاری'],
  ['personal_only', 'کاملاً شخصی'], ['not_using', 'هنوز از این سرویس استفاده نمی‌کنم'],
]
const yesNoUnknown: Option[] = [['needed', 'بله، نیاز دارم'], ['not_needed', 'خیر'], ['unknown', 'هنوز مطمئن نیستم']]
const featureStates: Option[] = [['specific', 'قابلیت‌های مشخص'], ['general', 'استفاده عمومی، بدون قابلیت خاص'], ['unknown', 'نمی‌دانم']]
const currentPlanStates: Option[] = [['selected_plan', 'انتخاب اشتراک'], ['not_used', 'اشتراک پولی ندارم / استفاده نمی‌کنم'], ['unknown', 'نمی‌دانم'], ['other', 'اشتراک دیگر']]
const requestedPlanStates: Option[] = [['selected_plan', 'یک اشتراک مشخص'], ['free_sufficient', 'نسخه رایگان برای کارم کافی است'], ['not_needed', 'به این سرویس نیاز ندارم'], ['unknown', 'هنوز نمی‌دانم'], ['other', 'اشتراک دیگر']]
const payerOptions: Option[] = [['employee', 'خود کارمند'], ['company', 'شرکت'], ['other_org', 'شخص یا سازمان دیگر'], ['unknown', 'نامشخص']]
const fundingOptions: Option[] = [['requested', 'بله، تقبل هزینه را درخواست می‌کند'], ['not_requested', 'خیر'], ['unknown', 'نامشخص']]
const emptyDraft = (): Draft => ({ employee: { full_name: '', department_id: null, job_title_id: null }, confirmed_no_ai_need: false, services: [] })

export function InterviewWizard() {
  const { employeeId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()
  const [reference, setReference] = useState<ReferenceData | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<'idle' | 'local' | 'waiting' | 'saving' | 'saved' | 'offline' | 'error'>('idle')
  const [error, setError] = useState('')
  const [serviceSearch, setServiceSearch] = useState('')
  const [category, setCategory] = useState('')
  const [expandedService, setExpandedService] = useState<string | null>(null)
  const [quickAdd, setQuickAdd] = useState<{ kind: 'department' | 'job_title' | 'service' | 'feature' | 'purpose'; serviceId?: string; intent?: 'used' | 'needed' } | null>(null)
  const [conflict, setConflict] = useState<{ serverVersion: number; local: SaveQueueItem } | null>(null)
  const [confirmNoUse, setConfirmNoUse] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState<ServiceDraft | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [employeeRecordId, setEmployeeRecordId] = useState(employeeId ?? '')
  const sessionRef = useRef(session)
  sessionRef.current = session
  const versionRef = useRef(1)
  const dirtyRef = useRef(false)
  const queued = useRef<SaveQueueItem | null>(null)
  const activeSaveRef = useRef<SaveQueueItem | null>(null)
  const savingRef = useRef(false)
  const routeIdRef = useRef(employeeId)
  const draftRef = useRef(draft)
  const queueKeyFor = useCallback((id?: string) => queueKey(id || employeeRecordId || 'new'), [employeeRecordId])
  const isOnline = typeof navigator === 'undefined' || navigator.onLine

  useEffect(() => { draftRef.current = draft }, [draft])
  useEffect(() => { dirtyRef.current = dirty }, [dirty])
  useEffect(() => { routeIdRef.current = employeeId }, [employeeId])
  const loadData = useCallback(async () => {
    const currentSession = sessionRef.current
    if (!currentSession) return
    setLoading(true)
    setError('')
    try {
      const refsPromise = getReferenceData(currentSession.accessToken)
      if (!employeeId) {
        const refs = await refsPromise
        setEmployeeRecordId('')
        const pending = sessionStorage.getItem(queueKey('new'))
        if (pending) {
          const item = JSON.parse(pending) as SaveQueueItem
          setDraft(item.draft)
          queued.current = item
          setDirty(true)
        } else setDraft(emptyDraft())
        versionRef.current = 1
        setReference(refs)
      } else {
        const [refs, employee, interview] = await Promise.all([
          refsPromise,
          apiRequest<Record<string, unknown>>(`/api/employees/${employeeId}`, currentSession.accessToken),
          apiRequest<InterviewResponse>(`/api/employees/${employeeId}/interview`, currentSession.accessToken),
        ])
        setEmployeeRecordId(employeeId)
        versionRef.current = interview.version
        const serverDraft: Draft = {
          employee: {
            full_name: String(employee.full_name ?? ''),
            department_id: employee.department_id ? String(employee.department_id) : null,
            job_title_id: employee.job_title_id ? String(employee.job_title_id) : null,
          },
          confirmed_no_ai_need: interview.confirmed_no_ai_need,
          services: (interview.interview_ai_services ?? []).map((answer) => ({
            service_id: String(answer.service_id),
            usage_type: answer.usage_type ? String(answer.usage_type) : null,
            future_need_status: answer.future_need_status ? String(answer.future_need_status) : null,
            current_feature_status: answer.current_feature_status ? String(answer.current_feature_status) : null,
            future_feature_status: answer.future_feature_status ? String(answer.future_feature_status) : null,
            current_plan_status: answer.current_plan_status ? String(answer.current_plan_status) : null,
            current_plan_id: answer.current_plan_id ? String(answer.current_plan_id) : null,
            current_plan_other: answer.current_plan_other ? String(answer.current_plan_other) : null,
            current_plan_payer: answer.current_plan_payer ? String(answer.current_plan_payer) : null,
            company_funding_request: answer.company_funding_request ? String(answer.company_funding_request) : null,
            requested_plan_status: answer.requested_plan_status ? String(answer.requested_plan_status) : null,
            requested_plan_id: answer.requested_plan_id ? String(answer.requested_plan_id) : null,
            requested_plan_other: answer.requested_plan_other ? String(answer.requested_plan_other) : null,
            features: ((answer.interview_service_features as Array<Record<string, unknown>>) ?? []).map((feature) => ({ feature_id: String(feature.feature_id), intent: String(feature.intent) as 'used' | 'needed' })),
            purposes: ((answer.interview_service_purposes as Array<Record<string, unknown>>) ?? []).map((purpose) => ({ purpose_id: String(purpose.purpose_id), intent: String(purpose.intent) as 'used' | 'needed' })),
          })),
        }
        const pending = sessionStorage.getItem(queueKey(employeeId))
        if (pending) {
          const item = JSON.parse(pending) as SaveQueueItem
          if (item.expected_version === interview.version) {
            setDraft(item.draft)
            queued.current = item
            setDirty(true)
          } else {
            setDraft(item.draft)
            setConflict({ serverVersion: interview.version, local: item })
          }
        } else setDraft(serverDraft)
        setStep(interview.status === 'completed' ? 4 : 0)
        setReference(refs)
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'مصاحبه دریافت نشد.')
    } finally { setLoading(false) }
  }, [employeeId])

  useEffect(() => { void loadData() }, [loadData])

  const selectedIds = useMemo(() => new Set(draft.services.map((service) => service.service_id)), [draft.services])
  const activeServices = (reference?.services ?? []).filter((service) => service.is_active !== false)
  const filteredServices = activeServices.filter((service) => {
    const matchesText = `${service.name_fa ?? ''} ${service.name_en ?? ''}`.toLocaleLowerCase('fa').includes(serviceSearch.toLocaleLowerCase('fa'))
    return matchesText && (!category || service.category_id === category)
  })
  const serviceName = (id: string) => {
    const service = reference?.services.find((item) => item.id === id)
    if (!service) return 'سرویس غیرفعال'
    return `${String(service.name_fa ?? 'سرویس')}${service.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}`
  }

  function changeDraft(updater: (value: Draft) => Draft) {
    dirtyRef.current = true
    setDraft((current) => updater(current))
    setDirty(true)
  }

  function patchService(serviceId: string, patch: Partial<ServiceDraft>) {
    changeDraft((current) => ({ ...current, services: current.services.map((service) => service.service_id === serviceId ? { ...service, ...patch } : service) }))
  }

  function toggleRelation(serviceId: string, kind: 'features' | 'purposes', id: string, intent: 'used' | 'needed') {
    const target = draft.services.find((service) => service.service_id === serviceId)
    if (!target) return
    const old = target[kind]
    const exists = old.some((item) => (kind === 'features' ? (item as FeatureChoice).feature_id : (item as PurposeChoice).purpose_id) === id && item.intent === intent)
    const next = exists
      ? old.filter((item) => !((kind === 'features' ? (item as FeatureChoice).feature_id : (item as PurposeChoice).purpose_id) === id && item.intent === intent))
      : [...old, kind === 'features' ? { feature_id: id, intent } : { purpose_id: id, intent } as never]
    patchService(serviceId, { [kind]: next } as Partial<ServiceDraft>)
  }

  function addService(id: string) {
    if (selectedIds.has(id)) {
      const selected = draft.services.find((service) => service.service_id === id)
      if (selected) setConfirmRemove(selected)
      return
    }
    const item = reference?.services.find((service) => service.id === id)
    const notApplicable = item?.features_applicable === false
    const next: ServiceDraft = {
      service_id: id, usage_type: null, future_need_status: null,
      current_feature_status: notApplicable ? 'not_applicable' : null,
      future_feature_status: notApplicable ? 'not_applicable' : null,
      current_plan_status: null, current_plan_id: null, current_plan_other: null,
      current_plan_payer: null, company_funding_request: null,
      requested_plan_status: null, requested_plan_id: null, requested_plan_other: null,
      features: [], purposes: [],
    }
    changeDraft((current) => ({ ...current, confirmed_no_ai_need: false, services: [...current.services, next] }))
    setExpandedService(id)
  }

  function setUsage(service: ServiceDraft, value: string) {
    const item = reference?.services.find((row) => row.id === service.service_id)
    const patch: Partial<ServiceDraft> = { usage_type: value }
    if (value === 'not_using') {
      patch.current_feature_status = 'not_applicable'
      patch.features = service.features.filter((choice) => choice.intent !== 'used')
      patch.purposes = service.purposes.filter((choice) => choice.intent !== 'used')
      if (service.future_need_status === 'not_needed') patch.current_plan_status = 'not_used'
    } else if (item?.features_applicable === false) patch.current_feature_status = 'not_applicable'
    else if (service.current_feature_status === 'not_applicable') patch.current_feature_status = null
    patchService(service.service_id, patch)
  }

  function setFutureNeed(service: ServiceDraft, value: string) {
    const item = reference?.services.find((row) => row.id === service.service_id)
    const patch: Partial<ServiceDraft> = { future_need_status: value }
    if (value !== 'needed') {
      patch.future_feature_status = 'not_applicable'
      patch.features = service.features.filter((choice) => choice.intent !== 'needed')
      patch.purposes = service.purposes.filter((choice) => choice.intent !== 'needed')
      patch.requested_plan_status = value === 'not_needed' ? 'not_needed' : 'unknown'
      patch.requested_plan_id = null
      patch.requested_plan_other = null
    } else if (item?.features_applicable === false) patch.future_feature_status = 'not_applicable'
    else if (service.future_feature_status === 'not_applicable') patch.future_feature_status = null
    patchService(service.service_id, patch)
  }

  function setCurrentPlan(serviceId: string, status: string) {
    patchService(serviceId, {
      current_plan_status: status,
      current_plan_id: null,
      current_plan_other: status === 'other' ? '' : null,
      current_plan_payer: null,
      company_funding_request: null,
    })
  }

  function setRequestedPlan(serviceId: string, status: string) {
    patchService(serviceId, {
      requested_plan_status: status,
      requested_plan_id: null,
      requested_plan_other: status === 'other' ? '' : null,
    })
  }

  const completeStep = (index: number): boolean => {
    if (index === 0) return draft.employee.full_name.trim().length >= 2
    if (index === 1) return draft.confirmed_no_ai_need || draft.services.length > 0
    if (index === 2) return draft.confirmed_no_ai_need || (draft.services.length > 0 && draft.services.every((service) => {
      const refService = reference?.services.find((row) => row.id === service.service_id)
      const needsCurrent = service.usage_type && service.usage_type !== 'not_using'
      const needsFuture = service.future_need_status === 'needed'
      const currentFeatureOk = !refService?.features_applicable || !needsCurrent || Boolean(service.current_feature_status)
      const futureFeatureOk = !refService?.features_applicable || !needsFuture || Boolean(service.future_feature_status)
      const currentPurposeOk = !needsCurrent || service.purposes.some((purpose) => purpose.intent === 'used')
      const futurePurposeOk = !needsFuture || service.purposes.some((purpose) => purpose.intent === 'needed')
      return currentFeatureOk && futureFeatureOk && currentPurposeOk && futurePurposeOk
    }))
    if (index === 3) return draft.confirmed_no_ai_need || (draft.services.length > 0 && draft.services.every((service) => {
      const selectedPlan = reference?.plans.find((plan) => plan.id === service.current_plan_id)
      const payerNeeded = service.current_plan_status === 'selected_plan' && ['paid', 'organization', 'education'].includes(String(selectedPlan?.plan_type))
      const currentChoiceValid = service.current_plan_status !== 'selected_plan' || Boolean(service.current_plan_id)
      const requestedChoiceValid = service.requested_plan_status !== 'selected_plan' || Boolean(service.requested_plan_id)
      const otherCurrentValid = service.current_plan_status !== 'other' || Boolean(service.current_plan_other?.trim())
      const otherRequestedValid = service.requested_plan_status !== 'other' || Boolean(service.requested_plan_other?.trim())
      return Boolean(service.usage_type && service.future_need_status && service.current_plan_status && service.requested_plan_status)
        && currentChoiceValid && requestedChoiceValid && otherCurrentValid && otherRequestedValid
        && (!payerNeeded || Boolean(service.current_plan_payer))
        && (service.current_plan_payer !== 'employee' || Boolean(service.company_funding_request))
    }))
    return draft.employee.full_name.trim().length >= 2 && completeStep(1) && completeStep(2) && completeStep(3)
  }
  const stepDone = steps.map((_, index) => completeStep(index))
  const progress = Math.round(stepDone.filter(Boolean).length / steps.length * 100)

  const flushSaves = useCallback(async (immediate?: SaveQueueItem) => {
    if (!session || savingRef.current) {
      if (immediate) queued.current = immediate
      if (savingRef.current) setSaving('waiting')
      return
    }
    if (immediate) queued.current = immediate
    savingRef.current = true
    let activeItem: SaveQueueItem | null = null
    let resolvedEmployeeId = routeIdRef.current || employeeRecordId
    try {
      while (queued.current) {
        let item = queued.current
        activeItem = item
        queued.current = null
        activeSaveRef.current = item
        if (item.draft.employee.full_name.trim().length < 2) {
          sessionStorage.setItem(queueKeyFor('new'), JSON.stringify(item))
          setSaving('waiting')
          break
        }
        setSaving(isOnline ? 'saving' : 'offline')
        if (!resolvedEmployeeId) {
          const created = await apiRequest<{ id: string; interview: { version: number } }>('/api/employees', session.accessToken, {
            method: 'POST', body: JSON.stringify(item.draft.employee),
          })
          resolvedEmployeeId = created.id
          setEmployeeRecordId(created.id)
          versionRef.current = created.interview.version
          item = { ...item, expected_version: created.interview.version }
          const oldKey = queueKey('new')
          sessionStorage.removeItem(oldKey)
        }
        const createdId = resolvedEmployeeId
        if (!createdId) throw new Error('شناسه مصاحبه آماده نیست؛ دوباره ذخیره کنید.')
        sessionStorage.setItem(queueKey(createdId), JSON.stringify({ ...item, expected_version: versionRef.current }))
        const saved = await apiRequest<{ version: number; status: string }>(`/api/employees/${createdId}/interview`, session.accessToken, {
          method: 'PUT',
          body: JSON.stringify({ ...item.draft, expected_version: versionRef.current, status: item.status }),
        })
        versionRef.current = saved.version
        activeItem = null
        activeSaveRef.current = null
        const savedKey = queueKey(createdId)
        const pending = sessionStorage.getItem(savedKey)
        if (pending) {
          const queuedItem = JSON.parse(pending) as SaveQueueItem
          if (queuedItem.status === item.status && JSON.stringify(queuedItem.draft) === JSON.stringify(item.draft)) sessionStorage.removeItem(savedKey)
        }
        setSaving('saved')
        setError('')
        if (item.status === 'completed') {
          notify('مصاحبه ثبت نهایی شد.')
          setStep(4)
        }
      }
      if (!queued.current && dirtyRef.current) {
        dirtyRef.current = false
        setDirty(false)
      }
      if (resolvedEmployeeId && !routeIdRef.current) {
        navigate(`/employees/${resolvedEmployeeId}/edit`, { replace: true })
      }
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : 'ذخیره انجام نشد.'
      setSaving(navigator.onLine ? 'error' : 'offline')
      setError(message)
      if (activeItem) queued.current = activeItem
      activeSaveRef.current = null
      if (activeItem && message.includes('مصاحبه روی دستگاه دیگری') && resolvedEmployeeId) {
        try {
          const latest = await apiRequest<InterviewResponse>(`/api/employees/${resolvedEmployeeId}/interview`, session.accessToken)
          setConflict({ serverVersion: latest.version, local: { ...activeItem, expected_version: latest.version } })
        } catch { /* retain pending local changes for a later retry */ }
      }
      if (activeItem) {
        sessionStorage.setItem(queueKey(resolvedEmployeeId || 'new'), JSON.stringify({ ...activeItem, expected_version: versionRef.current }))
      }
    } finally {
      activeSaveRef.current = null
      savingRef.current = false
    }
  }, [session, employeeRecordId, queueKeyFor, isOnline, navigate, notify])

  useEffect(() => {
    if (!dirty || !reference || loading || conflict) return
    const item: SaveQueueItem = { draft, expected_version: versionRef.current, status: 'draft' }
    const activeSave = activeSaveRef.current
    const sameAsActiveSave = Boolean(activeSave && JSON.stringify(activeSave.draft) === JSON.stringify(item.draft))
    if (!sameAsActiveSave) queued.current = item
    const localItem = sameAsActiveSave && activeSave ? activeSave : item
    try {
      sessionStorage.setItem(queueKeyFor(), JSON.stringify(localItem))
      setSaving(savingRef.current ? 'saving' : isOnline ? 'local' : 'offline')
      setError('')
    } catch {
      setSaving('error')
      setError('ذخیره محلی در این مرورگر انجام نشد؛ متن را کپی کنید و دوباره تلاش کنید.')
    }
  }, [draft, dirty, reference, loading, conflict, queueKeyFor, isOnline])

  useEffect(() => {
    const onOnline = () => { if (dirtyRef.current) setSaving('local') }
    const onOffline = () => { if (dirtyRef.current) setSaving('offline') }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || queued.current) { event.preventDefault(); event.returnValue = '' }
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])

  function selectStep(index: number) {
    setStep(index)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function completeInterview() {
    if (!completeStep(4)) {
      setError('پیش از ثبت نهایی، بخش‌های ناقص را تکمیل کنید.')
      const firstIncomplete = stepDone.findIndex((done) => !done)
      setStep(Math.max(0, firstIncomplete))
      return
    }
    setSubmitting(true)
    setError('')
    const item: SaveQueueItem = { draft, expected_version: versionRef.current, status: 'completed' }
    queued.current = item
    try { await flushSaves(item) }
    catch { /* the save queue keeps the draft for an explicit retry */ }
    finally { setSubmitting(false) }
  }

  function saveDraft() {
    if (draft.employee.full_name.trim().length < 2) {
      setError('برای همگام‌سازی پیش‌نویس، ابتدا نام کارمند را وارد کنید.')
      setStep(0)
      return
    }
    setError('')
    void flushSaves({ draft, expected_version: versionRef.current, status: 'draft' })
  }

  async function refreshReference() {
    const token = sessionRef.current?.accessToken
    if (!token) return
    const refs = await getReferenceData(token, true)
    setReference(refs)
  }

  function confirmNoAiUse(value: boolean) {
    changeDraft((current) => ({ ...current, confirmed_no_ai_need: value, services: value ? [] : current.services }))
  }

  const handleEmployee = <K extends keyof Draft['employee']>(key: K, value: Draft['employee'][K]) =>
    changeDraft((current) => ({ ...current, employee: { ...current.employee, [key]: value } }))

  if (loading) return <div className="surface-card loading-card"><span className="spinner" />در حال دریافت اطلاعات مصاحبه…</div>
  if (error && !reference) return <div className="form-alert error"><CircleAlert size={17} />{error}<button className="text-button" onClick={() => void loadData()}>تلاش دوباره</button></div>
  if (!reference) return null

  return (
    <div className="page-stack wizard-page" dir="rtl">
      <div className="page-intro-row"><div><p className="eyebrow">{employeeId ? 'ویرایش و ادامه مصاحبه' : 'مصاحبه تک‌به‌تک با کارمند'}</p><h2>{employeeId ? `مصاحبه ${draft.employee.full_name || ''}` : 'مصاحبه جدید'}</h2><p>انتخاب‌ها ابتدا روی همین دستگاه نگهداری می‌شوند؛ برای انتقال به دستگاه دیگر، پیش‌نویس را همگام کنید.</p></div><SaveStatus state={saving} /></div>
      {error && <div className="form-alert error"><CircleAlert size={16} />{error}<button className="text-button" onClick={() => void flushSaves()}>تلاش دوباره</button></div>}
      {conflict && <ConfirmDialog title="تعارض تغییرات بین دستگاه‌ها" danger confirmLabel="جایگزینی با نسخه همین دستگاه" onCancel={() => { sessionStorage.removeItem(queueKey(employeeId ?? 'new')); queued.current = null; dirtyRef.current = false; setDirty(false); setConflict(null); void loadData() }} onConfirm={() => { versionRef.current = conflict.serverVersion; setConflict(null); setDirty(true); queued.current = { ...conflict.local, expected_version: conflict.serverVersion }; void flushSaves({ ...conflict.local, expected_version: conflict.serverVersion }) }}><p>نسخه سرور از زمان همگام‌سازی محلی تغییر کرده است. برای جایگزینی، پاسخ‌های این دستگاه را بررسی و تأیید کنید؛ نسخه محلی پس از تأیید روی سرور ذخیره می‌شود.</p></ConfirmDialog>}
      <section className="wizard-stepper surface-card" aria-label="مراحل مصاحبه"><div className="progress-label"><span>پیشرفت مصاحبه</span><strong>{progress.toLocaleString('fa-IR')}٪</strong></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="step-list">{steps.map((label, index) => <button key={label} className={`step-button ${index === step ? 'current' : ''} ${stepDone[index] ? 'done' : ''}`} onClick={() => selectStep(index)} aria-current={index === step ? 'step' : undefined}><span className="step-number">{stepDone[index] ? <Check size={15} /> : index + 1}</span><span>{label}</span><small>{stepDone[index] ? 'تکمیل' : index === step ? 'در حال تکمیل' : 'ناقص'}</small></button>)}</div></section>

      {step === 0 && <section className="surface-card wizard-card"><div className="wizard-heading"><span className="step-icon">۱</span><div><h3>مشخصات فردی</h3><p>نام کارمند اجباری است؛ واحد و عنوان شغلی مستقل و قابل جست‌وجو هستند.</p></div></div><div className="wizard-form-grid"><label className="field-label">نام و نام خانوادگی<input className="field-input" value={draft.employee.full_name} onChange={(event) => handleEmployee('full_name', event.target.value)} placeholder="نام کامل کارمند" required /></label><div className="inline-select-field"><label className="field-label">واحد سازمانی<SearchableSelect label="واحد سازمانی" placeholder="انتخاب واحد" value={draft.employee.department_id ?? ''} options={reference.departments.filter((item) => item.is_active !== false || String(item.id) === String(draft.employee.department_id ?? '')).map((item) => [String(item.id), `${String(item.name)}${item.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}`, item.is_active === false])} onChange={(id) => handleEmployee('department_id', id || null)} /></label><button className="text-button" onClick={() => setQuickAdd({ kind: 'department' })}><Plus size={14} /> افزودن واحد</button></div><div className="inline-select-field"><label className="field-label">عنوان شغلی<SearchableSelect label="عنوان شغلی" placeholder="انتخاب عنوان" value={draft.employee.job_title_id ?? ''} options={reference.job_titles.filter((item) => item.is_active !== false || String(item.id) === String(draft.employee.job_title_id ?? '')).map((item) => [String(item.id), `${String(item.name)}${item.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}`, item.is_active === false])} onChange={(id) => handleEmployee('job_title_id', id || null)} /></label><button className="text-button" onClick={() => setQuickAdd({ kind: 'job_title' })}><Plus size={14} /> افزودن عنوان</button></div></div><Callout icon={<ShieldCheck size={16} />}>اطلاعات فقط برای مدیر مجاز ذخیره می‌شود. برای آزمایش از داده فرضی استفاده کنید.</Callout></section>}

      {step === 1 && <section className="surface-card wizard-card"><div className="wizard-heading"><span className="step-icon">۲</span><div><h3>سرویس‌های هوش مصنوعی</h3><p>استفاده فعلی و نیاز آینده برای هر سرویس جداگانه ثبت می‌شوند.</p></div></div><div className="service-tools"><label className="search-box"><Search size={16} /><input value={serviceSearch} onChange={(event) => setServiceSearch(event.target.value)} placeholder="جستجوی سرویس" /></label><SearchableSelect label="دسته‌بندی سرویس" placeholder="همه دسته‌بندی‌ها" value={category} options={[[ '', 'همه دسته‌بندی‌ها' ], ...reference.categories.filter((item) => item.is_active !== false).map((item): Option => [String(item.id), String(item.name_fa)])]} onChange={setCategory} /><button className="button button-secondary" onClick={() => setQuickAdd({ kind: 'service' })}><Plus size={15} /> سرویس جدید</button></div><div className="service-choice-grid">{filteredServices.map((service) => <button key={String(service.id)} className={`service-choice ${selectedIds.has(String(service.id)) ? 'selected' : ''}`} onClick={() => addService(String(service.id))}><ServiceLogo logoUrl={String(service.logo_url ?? '')} fallback={String(service.name_fa ?? service.name_en)} /><span><strong>{String(service.name_fa)}</strong><small>{String(reference.categories.find((item) => item.id === service.category_id)?.name_fa ?? '')}</small></span><span className="choice-check">{selectedIds.has(String(service.id)) ? <Check size={16} /> : <Plus size={15} />}</span></button>)}</div><div className="no-ai-callout"><label><input type="checkbox" checked={draft.confirmed_no_ai_need} onChange={(event) => event.target.checked ? setConfirmNoUse(true) : confirmNoAiUse(false)} />این کارمند در حال حاضر از هیچ سرویس هوش مصنوعی استفاده نمی‌کند و نیاز آینده‌ای هم ندارد.</label></div><div className="selected-services"><strong>انتخاب‌شده ({draft.services.length.toLocaleString('fa-IR')})</strong><div>{draft.services.map((service) => <span className="selected-chip" key={service.service_id}>{serviceName(service.service_id)}<button aria-label={`حذف ${serviceName(service.service_id)}`} onClick={() => setConfirmRemove(service)}><Trash2 size={13} /></button></span>)}</div></div></section>}

      {step === 2 && <section className="surface-card wizard-card"><div className="wizard-heading"><span className="step-icon">۳</span><div><h3>قابلیت‌ها و کاربردها</h3><p>برای هر سرویس، استفاده فعلی و قابلیت یا کاربرد موردنیاز آینده مستقل انتخاب می‌شود.</p></div></div>{draft.services.length === 0 ? <div className="empty-state compact-empty"><Activity size={21} /><p>سرویسی انتخاب نشده است؛ در صورت عدم استفاده، تأیید آن در مرحله قبل را بررسی کنید.</p></div> : <div className="answer-accordion">{draft.services.map((service) => <ServiceActivityCard key={service.service_id} service={service} serviceName={serviceName(service.service_id)} serviceMeta={reference.services.find((item) => item.id === service.service_id)} featureRows={reference.features.filter((row) => row.service_id === service.service_id)} purposeRows={reference.purposes} expanded={expandedService === service.service_id} onExpand={() => setExpandedService(expandedService === service.service_id ? null : service.service_id)} onToggle={toggleRelation} onFeatureState={(intent, value) => patchService(service.service_id, { [intent === 'used' ? 'current_feature_status' : 'future_feature_status']: value, features: value === 'specific' ? service.features : service.features.filter((row) => row.intent !== intent) })} onAddFeature={(intent) => setQuickAdd({ kind: 'feature', serviceId: service.service_id, intent })} onAddPurpose={(intent) => setQuickAdd({ kind: 'purpose', serviceId: service.service_id, intent })} />)}</div>}</section>}

      {step === 3 && <section className="surface-card wizard-card"><div className="wizard-heading"><span className="step-icon">۴</span><div><h3>نوع استفاده و اشتراک</h3><p>اشتراک فعلی، نیاز کاری آینده و پرداخت‌کننده هرکدام جداگانه ثبت می‌شوند.</p></div></div>{draft.services.length === 0 ? <Callout icon={<Check size={16} />}>برای این مصاحبه سرویس انتخاب نشده است.</Callout> : <div className="answer-accordion">{draft.services.map((service) => <SubscriptionCard key={service.service_id} service={service} serviceName={serviceName(service.service_id)} serviceMeta={reference.services.find((item) => item.id === service.service_id)} plans={reference.plans.filter((plan) => plan.service_id === service.service_id)} onUsage={(value) => setUsage(service, value)} onNeed={(value) => setFutureNeed(service, value)} onPatch={(patch) => patchService(service.service_id, patch)} onCurrentPlan={setCurrentPlan} onRequestedPlan={setRequestedPlan} />)}</div>}</section>}

      {step === 4 && <section className="surface-card wizard-card"><div className="wizard-heading"><span className="step-icon">۵</span><div><h3>بازبینی و ثبت نهایی</h3><p>پاسخ‌ها را مرور کنید؛ با انتخاب عنوان هر بخش می‌توانید مستقیماً آن را ویرایش کنید.</p></div></div><div className="review-person"><strong>{draft.employee.full_name || 'نام کارمند وارد نشده'}</strong><span>{String(reference.departments.find((item) => item.id === draft.employee.department_id)?.name ?? 'واحد نامشخص')} · {String(reference.job_titles.find((item) => item.id === draft.employee.job_title_id)?.name ?? 'عنوان نامشخص')}</span></div>{draft.confirmed_no_ai_need ? <Callout icon={<Check size={16} />}>کارمند استفاده فعلی و نیاز آینده به سرویس هوش مصنوعی ندارد.</Callout> : draft.services.map((service) => <ReviewService key={service.service_id} service={service} serviceName={serviceName(service.service_id)} reference={reference} />)}<div className="completion-note"><ShieldCheck size={16} /><span>ثبت نهایی فقط پس از تکمیل پاسخ‌های ضروری مجاز است. مصاحبه تکمیل‌شده همچنان قابل ویرایش خواهد بود.</span></div></section>}

      <footer className="wizard-navigation"><button className="button button-secondary" onClick={() => selectStep(Math.max(0, step - 1))} disabled={step === 0}><ChevronRight size={16} /> مرحله قبل</button><div className="wizard-nav-center"><span>{step + 1} از {steps.length}</span><button className="text-button" onClick={saveDraft} disabled={saving === 'saving'}><Save size={15} /> ذخیره پیش‌نویس در سامانه</button></div>{step < 4 ? <button className="button button-primary" onClick={() => { if (step === 0 && draft.employee.full_name.trim().length < 2) { setError('نام و نام خانوادگی را وارد کنید.'); return } selectStep(step + 1) }}>مرحله بعد <ChevronLeft size={16} /></button> : <button className="button button-primary" onClick={() => void completeInterview()} disabled={submitting || saving === 'saving'}><Check size={16} /> {submitting ? 'در حال ثبت…' : 'ثبت نهایی مصاحبه'}</button>}</footer>
      {quickAdd && <QuickAddDialog kind={quickAdd.kind} serviceId={quickAdd.serviceId} reference={reference} onClose={() => setQuickAdd(null)} onCreated={async (id) => { const kind = quickAdd.kind; const intent = quickAdd.intent; const serviceId = quickAdd.serviceId; await refreshReference(); if (kind === 'service') addService(id); if (kind === 'department') handleEmployee('department_id', id); if (kind === 'job_title') handleEmployee('job_title_id', id); if (kind === 'purpose' && intent && serviceId) toggleRelation(serviceId, 'purposes', id, intent); if (kind === 'feature' && intent && serviceId) toggleRelation(serviceId, 'features', id, intent); setQuickAdd(null) }} />}
      {confirmNoUse && <ConfirmDialog title="تأیید عدم استفاده از هوش مصنوعی" confirmLabel="ثبت عدم استفاده و نیاز" onCancel={() => setConfirmNoUse(false)} onConfirm={() => { confirmNoAiUse(true); setConfirmNoUse(false) }}><p>تمام سرویس‌های انتخاب‌شده و پاسخ‌های مربوط به آن‌ها از این پیش‌نویس پاک می‌شوند.</p></ConfirmDialog>}
      {confirmRemove && <ConfirmDialog title={`حذف پاسخ ${serviceName(confirmRemove.service_id)}`} danger confirmLabel="حذف سرویس و پاسخ‌ها" onCancel={() => setConfirmRemove(null)} onConfirm={() => { changeDraft((current) => ({ ...current, services: current.services.filter((item) => item.service_id !== confirmRemove.service_id) })); setConfirmRemove(null) }}><p>پاسخ‌های قابلیت، کاربرد و اشتراک همین سرویس از این مصاحبه حذف می‌شوند.</p></ConfirmDialog>}
    </div>
  )
}

function ServiceActivityCard({ service, serviceName, serviceMeta, featureRows, purposeRows, expanded, onExpand, onToggle, onFeatureState, onAddFeature, onAddPurpose }: {
  service: ServiceDraft; serviceName: string; serviceMeta?: Record<string, unknown>; featureRows: Array<Record<string, unknown>>; purposeRows: Array<Record<string, unknown>>; expanded: boolean
  onExpand: () => void; onToggle: (serviceId: string, kind: 'features' | 'purposes', id: string, intent: 'used' | 'needed') => void; onFeatureState: (intent: 'used' | 'needed', value: string) => void; onAddFeature: (intent: 'used' | 'needed') => void; onAddPurpose: (intent: 'used' | 'needed') => void
}) {
  const featureEnabled = serviceMeta?.features_applicable !== false
  return <article className="answer-card"><button className="answer-card-heading" onClick={onExpand} aria-expanded={expanded}><ServiceLogo logoUrl={String(serviceMeta?.logo_url ?? '')} fallback={serviceName} className="small-logo" /><strong>{serviceName}</strong><span className={`state-badge ${service.usage_type ? 'completed' : 'draft'}`}>{service.usage_type ? 'پاسخ ثبت شده' : 'در انتظار پاسخ مرحله بعد'}</span><ChevronLeft size={16} className={expanded ? 'chevron-down' : ''} /></button>{expanded && <div className="answer-card-content">{featureEnabled ? <div className="dual-feature-grid"><FeatureGroup title="قابلیت‌های مورد استفاده" status={service.current_feature_status} options={featureStates} rows={featureRows} selected={service.features.filter((row) => row.intent === 'used').map((row) => row.feature_id)} onState={(value) => onFeatureState('used', value)} onToggle={(id) => onToggle(service.service_id, 'features', id, 'used')} onAdd={() => onAddFeature('used')} /><FeatureGroup title="قابلیت‌های موردنیاز آینده" status={service.future_feature_status} options={featureStates} rows={featureRows} selected={service.features.filter((row) => row.intent === 'needed').map((row) => row.feature_id)} onState={(value) => onFeatureState('needed', value)} onToggle={(id) => onToggle(service.service_id, 'features', id, 'needed')} onAdd={() => onAddFeature('needed')} /></div> : <Callout icon={<Check size={15} />}>برای این سرویس، تفکیک قابلیت‌ها کاربرد ندارد.</Callout>}<div className="dual-feature-grid purpose-groups"><PurposeGroup title="کاربرد فعلی" rows={purposeRows} selected={service.purposes.filter((row) => row.intent === 'used').map((row) => row.purpose_id)} onToggle={(id) => onToggle(service.service_id, 'purposes', id, 'used')} onAdd={() => onAddPurpose('used')} /><PurposeGroup title="کاربرد موردنیاز آینده" rows={purposeRows} selected={service.purposes.filter((row) => row.intent === 'needed').map((row) => row.purpose_id)} onToggle={(id) => onToggle(service.service_id, 'purposes', id, 'needed')} onAdd={() => onAddPurpose('needed')} /></div></div>}</article>
}

function FeatureGroup({ title, status, options, rows, selected, onState, onToggle, onAdd }: {
  title: string; status: string | null; options: Option[]; rows: Array<Record<string, unknown>>; selected: string[]; onState: (value: string) => void; onToggle: (id: string) => void; onAdd: () => void
}) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().normalize('NFKC').toLocaleLowerCase('fa')
  const visibleRows = rows.filter((row) => row.is_active !== false || selected.includes(String(row.id)))
    .filter((row) => String(row.name_fa ?? '').normalize('NFKC').toLocaleLowerCase('fa').includes(normalizedQuery))
  return <div className="selection-group"><div className="group-title-row"><strong>{title}</strong><button className="text-button" onClick={onAdd}><Plus size={13} /> قابلیت جدید</button></div><div className="radio-chip-list">{options.map(([value, label]) => <label className={status === value ? 'choice-chip active' : 'choice-chip'} key={value}><input type="radio" name={`${title}-status`} checked={status === value} onChange={() => onState(value)} />{label}</label>)}</div>{status === 'specific' && <>{rows.length > 6 && <label className="search-box option-search"><Search size={14} /><input aria-label={`جستجوی ${title}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی قابلیت" /></label>}<div className="option-chip-grid">{visibleRows.map((row) => <label className="check-option" key={String(row.id)}><input type="checkbox" checked={selected.includes(String(row.id))} disabled={row.is_active === false && !selected.includes(String(row.id))} onChange={() => onToggle(String(row.id))} />{String(row.name_fa)}{row.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}</label>)}</div></>}</div>
}

function PurposeGroup({ title, rows, selected, onToggle, onAdd }: { title: string; rows: Array<Record<string, unknown>>; selected: string[]; onToggle: (id: string) => void; onAdd: () => void }) {
  const [query, setQuery] = useState('')
  const visibleRows = rows.filter((row) => row.is_active !== false || selected.includes(String(row.id)))
  const normalizedQuery = query.trim().normalize('NFKC').toLocaleLowerCase('fa')
  const filteredRows = visibleRows.filter((row) => String(row.name_fa ?? '').normalize('NFKC').toLocaleLowerCase('fa').includes(normalizedQuery))
  return <div className="selection-group"><div className="group-title-row"><strong>{title}</strong><button className="text-button" onClick={onAdd}><Plus size={13} /> کاربرد جدید</button></div>{rows.length > 6 && <label className="search-box option-search"><Search size={14} /><input aria-label={`جستجوی ${title}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی کاربرد" /></label>}<div className="option-chip-grid">{filteredRows.map((row) => <label className="check-option" key={String(row.id)}><input type="checkbox" checked={selected.includes(String(row.id))} disabled={row.is_active === false && !selected.includes(String(row.id))} onChange={() => onToggle(String(row.id))} />{String(row.name_fa)}{row.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}</label>)}</div></div>
}

function SubscriptionCard({ service, serviceName, serviceMeta, plans, onUsage, onNeed, onPatch, onCurrentPlan, onRequestedPlan }: {
  service: ServiceDraft; serviceName: string; serviceMeta?: Record<string, unknown>; plans: Array<Record<string, unknown>>
  onUsage: (value: string) => void; onNeed: (value: string) => void; onPatch: (patch: Partial<ServiceDraft>) => void
  onCurrentPlan: (serviceId: string, status: string) => void; onRequestedPlan: (serviceId: string, status: string) => void
}) {
  const currentPlan = plans.find((plan) => String(plan.id) === service.current_plan_id)
  const currentPlans = plans.filter((plan) => plan.is_active !== false || String(plan.id) === service.current_plan_id)
  const requestedPlans = plans.filter((plan) => plan.is_active !== false || String(plan.id) === service.requested_plan_id)
  const payerVisible = service.current_plan_status === 'selected_plan' && ['paid', 'organization', 'education'].includes(String(currentPlan?.plan_type))
  return (
    <article className="answer-card subscription-card">
      <div className="answer-card-heading static">
        <ServiceLogo logoUrl={String(serviceMeta?.logo_url ?? '')} fallback={serviceName} className="small-logo" />
        <strong>{serviceName}</strong>
      </div>
      <div className="answer-card-content">
        <div className="subscription-grid">
          <ChoiceField title="نوع استفاده فعلی" value={service.usage_type} options={useOptions} onChange={onUsage} />
          <ChoiceField title="آیا برای کار شرکت در آینده به این سرویس نیاز دارید؟" value={service.future_need_status} options={yesNoUnknown} onChange={onNeed} />
          <div className="selection-group">
            <strong>اشتراک فعلی</strong>
            <SearchableSelect label="وضعیت اشتراک فعلی" placeholder="انتخاب کنید" value={service.current_plan_status ?? ''} options={[[ '', 'انتخاب کنید' ] as Option, ...currentPlanStates]} onChange={(value) => onCurrentPlan(service.service_id, value)} />
            {service.current_plan_status === 'selected_plan' && <SearchableSelect label="اشتراک فعلی" placeholder="نوع اشتراک را انتخاب کنید" value={service.current_plan_id ?? ''} options={[
              [ '', 'نوع اشتراک را انتخاب کنید' ],
              ...currentPlans.map((plan): Option => [
                String(plan.id),
                `${String(plan.name_fa)}${plan.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : plan.price_amount == null ? ' · قیمت ثبت نشده' : ` · ${String(plan.price_amount)} ${String(plan.currency ?? '')}`}`,
                plan.is_active === false,
              ]),
            ]} onChange={(value) => {
              const selected = plans.find((plan) => String(plan.id) === value)
              const paid = ['paid', 'organization', 'education'].includes(String(selected?.plan_type))
              onPatch({
                current_plan_id: value || null,
                current_plan_payer: paid ? service.current_plan_payer : null,
                company_funding_request: paid && service.current_plan_payer === 'employee' ? service.company_funding_request : null,
              })
            }} />}
            {service.current_plan_status === 'other' && <input className="field-input" value={service.current_plan_other ?? ''} onChange={(event) => onPatch({ current_plan_other: event.target.value })} placeholder="نام اشتراک دیگر" />}
          </div>
          <div className="selection-group">
            <strong>اشتراک موردنیاز برای کار شرکت</strong>
            {service.future_need_status === 'needed' ? <>
              <SearchableSelect label="نوع اشتراک موردنیاز" placeholder="انتخاب کنید" value={service.requested_plan_status ?? ''} options={[[ '', 'انتخاب کنید' ] as Option, ...requestedPlanStates.filter(([value]) => value !== 'not_needed')]} onChange={(value) => onRequestedPlan(service.service_id, value)} />
              {service.requested_plan_status === 'selected_plan' && <SearchableSelect label="اشتراک موردنیاز" placeholder="طرح موردنیاز را انتخاب کنید" value={service.requested_plan_id ?? ''} options={[
                [ '', 'طرح موردنیاز را انتخاب کنید' ],
                ...requestedPlans.map((plan): Option => [String(plan.id), `${String(plan.name_fa)}${plan.is_active === false ? ' · غیرفعال (پاسخ قبلی)' : ''}`, plan.is_active === false]),
              ]} onChange={(value) => onPatch({ requested_plan_id: value || null })} />}
              {service.requested_plan_status === 'other' && <input className="field-input" value={service.requested_plan_other ?? ''} onChange={(event) => onPatch({ requested_plan_other: event.target.value })} placeholder="نام اشتراک موردنیاز" />}
            </> : <span className="input-hint">ابتدا نیاز آینده را مشخص کنید.</span>}
          </div>
        </div>
        {payerVisible && <div className="payer-box">
          <ChoiceField title="چه کسی هزینه اشتراک فعلی را می‌پردازد؟" value={service.current_plan_payer} options={payerOptions} onChange={(value) => onPatch({ current_plan_payer: value, company_funding_request: value === 'employee' ? service.company_funding_request : null })} />
          {service.current_plan_payer === 'employee' && <ChoiceField title="آیا کارمند درخواست دارد شرکت هزینه اشتراک فعلی را تقبل کند؟" value={service.company_funding_request} options={fundingOptions} onChange={(value) => onPatch({ company_funding_request: value })} />}
        </div>}
      </div>
    </article>
  )
}

function ServiceLogo({ logoUrl, fallback, className = '' }: { logoUrl: string; fallback: string; className?: string }) {
  const [failedUrl, setFailedUrl] = useState('')
  const label = fallback.trim().slice(0, 1) || '؟'
  return <span className={`service-logo ${className}`}>{logoUrl && failedUrl !== logoUrl ? <img src={logoUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" onError={() => setFailedUrl(logoUrl)} /> : label}</span>
}

function ChoiceField({ title, value, options, onChange }: { title: string; value: string | null; options: Option[]; onChange: (value: string) => void }) {
  return <fieldset className="selection-group"><legend>{title}</legend><div className="radio-chip-list">{options.map(([id, label]) => <label className={value === id ? 'choice-chip active' : 'choice-chip'} key={id}><input type="radio" name={`${title}-choice`} checked={value === id} onChange={() => onChange(id)} />{label}</label>)}</div></fieldset>
}

function ReviewService({ service, serviceName, reference }: { service: ServiceDraft; serviceName: string; reference: ReferenceData }) {
  const label = (rows: Array<Record<string, unknown>>, id: string | null, field: string) => String(rows.find((row) => row.id === id)?.[field] ?? '—')
  const usedFeatures = service.features.filter((item) => item.intent === 'used').map((item) => label(reference.features, item.feature_id, 'name_fa'))
  const neededFeatures = service.features.filter((item) => item.intent === 'needed').map((item) => label(reference.features, item.feature_id, 'name_fa'))
  const usedPurposes = service.purposes.filter((item) => item.intent === 'used').map((item) => label(reference.purposes, item.purpose_id, 'name_fa'))
  const neededPurposes = service.purposes.filter((item) => item.intent === 'needed').map((item) => label(reference.purposes, item.purpose_id, 'name_fa'))
  const current = label(reference.plans, service.current_plan_id, 'name_fa')
  const requested = label(reference.plans, service.requested_plan_id, 'name_fa')
  return <article className="review-service"><h4>{serviceName}</h4><div className="review-facts"><ReviewFact label="استفاده فعلی" value={useOptions.find(([key]) => key === service.usage_type)?.[1] ?? '—'} /><ReviewFact label="نیاز آینده" value={yesNoUnknown.find(([key]) => key === service.future_need_status)?.[1] ?? '—'} /><ReviewFact label="اشتراک فعلی" value={service.current_plan_status === 'selected_plan' ? current : currentPlanStates.find(([key]) => key === service.current_plan_status)?.[1] ?? '—'} /><ReviewFact label="اشتراک موردنیاز" value={service.requested_plan_status === 'selected_plan' ? requested : requestedPlanStates.find(([key]) => key === service.requested_plan_status)?.[1] ?? '—'} /><ReviewFact label="پرداخت‌کننده فعلی" value={payerOptions.find(([key]) => key === service.current_plan_payer)?.[1] ?? '—'} /><ReviewFact label="درخواست تأمین هزینه شخصی" value={fundingOptions.find(([key]) => key === service.company_funding_request)?.[1] ?? '—'} /></div><p><strong>کاربرد فعلی:</strong> {usedPurposes.join('، ') || '—'}</p><p><strong>کاربرد آینده:</strong> {neededPurposes.join('، ') || '—'}</p><p><strong>قابلیت فعلی:</strong> {usedFeatures.join('، ') || '—'}</p><p><strong>قابلیت آینده:</strong> {neededFeatures.join('، ') || '—'}</p></article>
}

function ReviewFact({ label, value }: { label: string; value: string }) { return <div><small>{label}</small><strong>{value}</strong></div> }
function Callout({ icon, children }: { icon: ReactNode; children: ReactNode }) { return <div className="wizard-callout">{icon}<span>{children}</span></div> }

function SaveStatus({ state }: { state: string }) {
  const label: Record<string, string> = { idle: 'بدون تغییر جدید', local: 'روی این دستگاه ذخیره شد', waiting: 'آماده همگام‌سازی…', saving: 'در حال همگام‌سازی دسته‌ای…', saved: 'روی سرور همگام شد', offline: 'آفلاین · پاسخ‌ها روی این دستگاه محفوظ‌اند', error: 'ذخیره/همگام‌سازی ناموفق' }
  return <div className={`save-status ${state}`}><Cloud size={15} /><span>{label[state] ?? label.idle}</span></div>
}

function QuickAddDialog({ kind, serviceId, reference, onClose, onCreated }: {
  kind: 'department' | 'job_title' | 'service' | 'feature' | 'purpose'; serviceId?: string
  reference: ReferenceData; onClose: () => void; onCreated: (id: string) => Promise<void>
}) {
  const { session } = useAuth()
  const notify = useToast()
  const [busy, setBusy] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const apiResource = kind === 'job_title' ? 'job-titles' : kind === 'department' ? 'departments' : `${kind === 'feature' ? 'features' : kind === 'purpose' ? 'purposes' : 'services'}`
  const title = kind === 'department' ? 'افزودن واحد سازمانی' : kind === 'job_title' ? 'افزودن عنوان شغلی' : kind === 'service' ? 'افزودن سرویس' : kind === 'feature' ? 'افزودن قابلیت' : 'افزودن کاربرد'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) return
    const form = new FormData(event.currentTarget)
    const fa = String(form.get('name_fa') ?? '').trim()
    const en = String(form.get('name_en') ?? '').trim()
    const payload: Record<string, unknown> = kind === 'department' || kind === 'job_title' ? { name: fa } : { name_fa: fa, name_en: en || null }
    if (kind === 'service') {
      if (!categoryId) {
        notify('دسته‌بندی سرویس را انتخاب کنید.', 'error')
        return
      }
      const slug = String(form.get('slug') ?? '').trim()
      Object.assign(payload, { slug, category_id: categoryId, features_applicable: true })
    }
    if (kind === 'feature') Object.assign(payload, { service_id: serviceId })
    try {
      setBusy(true)
      const created = await apiRequest<{ id: string }>(`/api/master/${apiResource}`, session.accessToken, { method: 'POST', body: JSON.stringify(payload) })
      await onCreated(created.id)
      notify(`${title} ذخیره شد.`)
    } catch (saveError) { notify(saveError instanceof Error ? saveError.message : 'ذخیره انجام نشد.', 'error') }
    finally { setBusy(false) }
  }
  return <div className="dialog-backdrop"><section className="confirm-dialog quick-add-dialog" role="dialog" aria-modal="true" aria-labelledby="quick-add-title"><h2 id="quick-add-title">{title}</h2><form onSubmit={submit} className="form-stack">{kind !== 'department' && kind !== 'job_title' && <label className="field-label">نام فارسی<input className="field-input" name="name_fa" required autoFocus /></label>}{kind === 'department' || kind === 'job_title' ? <label className="field-label">{kind === 'department' ? 'نام واحد' : 'عنوان شغلی'}<input className="field-input" name="name_fa" required autoFocus /></label> : null}{kind !== 'department' && kind !== 'job_title' && <label className="field-label">نام انگلیسی (اختیاری)<input className="field-input" name="name_en" /></label>}{kind === 'service' && <><label className="field-label">شناسه انگلیسی<input className="field-input" name="slug" pattern="[a-z0-9-]+" required placeholder="example-service" /></label><div className="field-label">دسته‌بندی<SearchableSelect label="دسته‌بندی سرویس جدید" placeholder="انتخاب دسته‌بندی" value={categoryId} options={reference.categories.filter((row) => row.is_active !== false).map((row): Option => [String(row.id), String(row.name_fa)])} onChange={setCategoryId} /></div></>}<footer><button type="button" className="button button-secondary" onClick={onClose}>انصراف</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیره و انتخاب'}</button></footer></form></section></div>
}
