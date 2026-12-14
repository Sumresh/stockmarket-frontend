import { createClient } from '@supabase/supabase-js'

// ── Supabase config ───────────────────────────────────────────
// The publishable/anon key is designed to be public. Real protection comes
// from Row Level Security on the database (see backend supabase/schema.sql)
// and from the backend verifying the user's access token.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://gsxexhhlqotqidkbrfoq.supabase.co'
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_2yFBwS1aXvPnmd0tcDG93w_vjTkjzua'

// Where auth emails / Google should send users back to. Always the site the
// user is actually on (localhost in dev, the Vercel domain in production) --
// the old logic forced localhost back to production, which broke local testing.
// Every origin used here must be listed in Supabase → Authentication →
// URL Configuration → Redirect URLs.
export const SITE_URL =
  import.meta.env.VITE_SITE_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'https://niftybuddy.vercel.app')

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    flowType: 'pkce',          // OAuth returns ?code=… which is exchanged securely in the browser
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
})

// ── Auth helpers ──────────────────────────────────────────────

export const signUp = (email, password, metadata) =>
  supabase.auth.signUp({
    email,
    password,
    options: { data: metadata, emailRedirectTo: `${SITE_URL}/auth/callback` },
  })

export const signIn = (email, password) =>
  supabase.auth.signInWithPassword({ email, password })

/** Google sign-in. `next` is where to land after a successful login. */
export const signInWithGoogle = (next = '/dashboard') =>
  supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: 'select_account' },
    },
  })

export const sendPasswordReset = (email) =>
  supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent('/auth?mode=reset')}`,
  })

export const updatePassword = (password) => supabase.auth.updateUser({ password })

export const signOut = () => supabase.auth.signOut()

export const getSession = () => supabase.auth.getSession()
