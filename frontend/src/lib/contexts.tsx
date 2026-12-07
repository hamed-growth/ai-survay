import { createContext, useContext } from 'react'

export type AdminSession = { accessToken: string; email: string; userId: string }
export type ToastKind = 'success' | 'error' | 'info'
export type AuthContextValue = {
  session: AdminSession | null
  loading: boolean
  signOut: () => Promise<void>
}
export type AppBranding = {
  application_name: string
  organization_name: string
  description: string
}

export const AuthContext = createContext<AuthContextValue | null>(null)
export const ToastContext = createContext<(text: string, kind?: ToastKind) => void>(() => undefined)
export const BrandingContext = createContext<{
  branding: AppBranding
  setBranding: (value: AppBranding) => void
} | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside the application')
  return context
}

export function useToast() {
  return useContext(ToastContext)
}

export function useBranding() {
  const context = useContext(BrandingContext)
  if (!context) throw new Error('useBranding must be used inside the application')
  return context
}
