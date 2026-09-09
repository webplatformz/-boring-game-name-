import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !publishableKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY — copy .env.example to .env.local and fill them in.',
  )
}

// linkIdentity()'s Google OAuth round-trip returns via a `?code=` callback,
// which supabase-js only accepts when the client is configured for the PKCE
// flow — the default 'implicit' flow rejects it as a flow-type mismatch and
// silently drops the session, leaving the browser signed in anonymously.
export const supabase = createClient(url, publishableKey, { auth: { flowType: 'pkce' } })
