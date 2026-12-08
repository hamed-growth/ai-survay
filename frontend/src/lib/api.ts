export type JsonObject = Record<string, unknown>

export type Employee = {
  id: string
  full_name: string
  department_id: string | null
  job_title_id: string | null
  created_at: string
  updated_at: string
  interview?: InterviewSummary | null
}

export type InterviewSummary = {
  id: string
  employee_id: string
  status: 'draft' | 'completed'
  version: number
  confirmed_no_ai_need: boolean
  created_at: string
  updated_at: string
  completed_at: string | null
}

export type ReferenceData = {
  departments: Array<Record<string, unknown>>
  job_titles: Array<Record<string, unknown>>
  categories: Array<Record<string, unknown>>
  services: Array<Record<string, unknown>>
  features: Array<Record<string, unknown>>
  plans: Array<Record<string, unknown>>
  purposes: Array<Record<string, unknown>>
}

const pendingGetRequests = new Map<string, Promise<unknown>>()
const REFERENCE_CACHE_TTL_MS = 60_000
let referenceCache: { data: ReferenceData; expiresAt: number } | null = null
let referenceRequest: { token: string; promise: Promise<ReferenceData> } | null = null

export async function getReferenceData(token: string, refresh = false): Promise<ReferenceData> {
  if (!refresh && referenceCache && referenceCache.expiresAt > Date.now()) return referenceCache.data
  if (!refresh && referenceRequest?.token === token) return referenceRequest.promise

  const promise = apiRequest<ReferenceData>('/api/reference', token)
  const request = { token, promise }
  referenceRequest = request
  try {
    const data = await promise
    if (referenceRequest === request) {
      referenceCache = { data, expiresAt: Date.now() + REFERENCE_CACHE_TTL_MS }
    }
    return data
  } finally {
    if (referenceRequest === request) referenceRequest = null
  }
}

export function clearReferenceDataCache(): void {
  referenceCache = null
  referenceRequest = null
}

export function apiRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const url = `${import.meta.env.VITE_API_BASE_URL || ''}${path}`
  const request = async (): Promise<T> => {
    const response = await fetch(url, { ...init, headers })
    if (!response.ok) {
      let message = 'درخواست انجام نشد. دوباره تلاش کنید.'
      try {
        const body = (await response.json()) as { detail?: string }
        if (body.detail) message = body.detail
      } catch { /* the server returned no readable error body */ }
      if (response.status === 401) message = 'نشست شما پایان یافته است. دوباره وارد شوید.'
      throw new Error(message)
    }
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  // React StrictMode can replay mount effects in development. Coalesce only identical,
  // in-flight GETs; callers may add a short-lived cache for slowly changing reference data.
  if (init !== undefined) return request()

  const key = `${token}\n${url}`
  const pending = pendingGetRequests.get(key)
  if (pending) return pending as Promise<T>

  const promise = request()
  pendingGetRequests.set(key, promise)
  const clear = () => {
    if (pendingGetRequests.get(key) === promise) pendingGetRequests.delete(key)
  }
  void promise.then(clear, clear)
  return promise
}

export function queueKey(employeeId: string): string {
  return `ai-needs-pending:${employeeId}`
}

export function hasPendingChanges(): boolean {
  return Object.keys(sessionStorage).some((key) => key.startsWith('ai-needs-pending:'))
}

export function clearPendingChanges(): void {
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('ai-needs-pending:')) sessionStorage.removeItem(key)
  }
}

export async function backupRequestBody(value: unknown): Promise<{ body: Blob; headers: HeadersInit }> {
  const json = JSON.stringify(value)
  if (typeof CompressionStream === 'undefined') {
    return { body: new Blob([json], { type: 'application/json' }), headers: {} }
  }
  const compressed = new Blob([json])
    .stream()
    .pipeThrough(new CompressionStream('gzip'))
  const bytes = await new Response(compressed).arrayBuffer()
  return {
    body: new Blob([bytes], { type: 'application/json' }),
    headers: { 'Content-Encoding': 'gzip' },
  }
}

