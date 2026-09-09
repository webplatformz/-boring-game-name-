import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabaseClient'
import { markProfileNonAnonymous } from '../game/remoteSave'

export type AuthStatus = 'loading' | 'ready' | 'error'

export interface AuthValue {
  status: AuthStatus
  user: User | null
  session: Session | null
  error: string | null
  /** True once the anonymous-sign-in/session bootstrap has resolved and the
   * current user has no linked identity (i.e. hasn't linked Google yet). */
  isAnonymous: boolean
  /** Starts the Google identity-linking flow. Resolves with an error message
   * if the redirect couldn't be started (e.g. manual linking isn't enabled in
   * the Supabase dashboard yet); on success the browser navigates away, so
   * there is no "linked" resolution to wait for here — the returning page
   * load picks up the new session via onAuthStateChange below. */
  linkGoogle: () => Promise<{ error: string | null }>
}

const AuthContext = createContext<AuthValue | null>(null)

/** Strips OAuth callback params (?code=...&state=...) left in the URL after
 * linkIdentity's redirect round-trip, so they don't linger or get reused. */
function clearOAuthCallbackParams() {
  if (!window.location.search) return
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<Omit<AuthValue, 'linkGoogle'>>({
    status: 'loading',
    user: null,
    session: null,
    error: null,
    isAnonymous: false,
  })
  // linkIdentity's redirect round-trip reloads the page, so a ref-based
  // "was anonymous, now isn't" transition check can't see across that
  // boundary — the returning page load already has a non-anonymous session
  // from the start. Track which user id we've already synced instead, so a
  // freshly-linked (or already-linked, from a previous session) user gets
  // the profiles row updated exactly once per page load, not on every
  // token-refresh auth event.
  const syncedUserId = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false

    function applySession(user: User | null, session: Session | null) {
      const isAnonymous = user?.is_anonymous ?? false
      if (user && !isAnonymous && syncedUserId.current !== user.id) {
        syncedUserId.current = user.id
        markProfileNonAnonymous(user.id)
      }
      setValue({ status: 'ready', user, session, error: null, isAnonymous })
    }

    async function init() {
      const { data: { session: existing } } = await supabase.auth.getSession()
      if (cancelled) return
      clearOAuthCallbackParams()
      if (existing) {
        applySession(existing.user, existing)
        return
      }
      const { data, error } = await supabase.auth.signInAnonymously()
      if (cancelled) return
      if (error) {
        setValue({ status: 'error', user: null, session: null, error: error.message, isAnonymous: false })
        return
      }
      applySession(data.user, data.session)
    }

    init()

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return
      applySession(session?.user ?? null, session)
    })

    return () => {
      cancelled = true
      listener.subscription.unsubscribe()
    }
  }, [])

  async function linkGoogle(): Promise<{ error: string | null }> {
    const redirectTo = `${window.location.origin}${window.location.pathname}`
    const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo } })
    return { error: error?.message ?? null }
  }

  return <AuthContext.Provider value={{ ...value, linkGoogle }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
