import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'

export type AuthStatus = 'loading' | 'ready' | 'error'

export interface AuthValue {
  status: AuthStatus
  user: User | null
  session: Session | null
  error: string | null
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<AuthValue>({ status: 'loading', user: null, session: null, error: null })

  useEffect(() => {
    let cancelled = false

    async function init() {
      const { data: { session: existing } } = await supabase.auth.getSession()
      if (cancelled) return
      if (existing) {
        setValue({ status: 'ready', user: existing.user, session: existing, error: null })
        return
      }
      const { data, error } = await supabase.auth.signInAnonymously()
      if (cancelled) return
      if (error) {
        setValue({ status: 'error', user: null, session: null, error: error.message })
        return
      }
      setValue({ status: 'ready', user: data.user, session: data.session, error: null })
    }

    init()

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return
      setValue((prev) => ({ ...prev, status: 'ready', user: session?.user ?? null, session }))
    })

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
    }
  }, [])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
