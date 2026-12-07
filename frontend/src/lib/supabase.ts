import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY) as
  | string
  | undefined

export const supabaseConfigured = Boolean(url && key)
export const supabase = supabaseConfigured && url && key ? createClient(url, key) : null

export async function apiFetch(path: string, accessToken?: string) {
  const headers = new Headers()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  return fetch(`${import.meta.env.VITE_API_BASE_URL || ''}${path}`, { headers })
}
