import { createContext, useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  supabase, signUp, signIn, signOut, signInWithGoogle, sendPasswordReset, updatePassword,
} from '../utils/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ? buildUserObj(session.user) : null)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ? buildUserObj(session.user) : null)
      // User clicked the link in a password-reset email → let them set a new password.
      if (event === 'PASSWORD_RECOVERY') navigate('/auth?mode=reset', { replace: true })
    })

    // The API layer fires this on a 401 (expired/invalid session).
    const onExpired = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) setUser(null)
    }
    window.addEventListener('auth:expired', onExpired)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('auth:expired', onExpired)
    }
  }, [navigate])

  const register = async ({ name, email, password }) => {
    const { data, error } = await signUp(email, password, { name })
    if (error) throw new Error(friendlyAuthError(error))
    if (data.session?.user) {
      const u = buildUserObj(data.session.user)
      setUser(u)
      return u
    }
    // Supabase returns a user with no identities when the email is already registered.
    if (data.user && data.user.identities?.length === 0) {
      throw new Error('An account with this email already exists. Sign in instead, or continue with Google.')
    }
    if (data.user && !data.session) return { emailConfirmationRequired: true, email }
    throw new Error('Registration failed. Please try again.')
  }

  const login = async (email, password) => {
    const { data, error } = await signIn(email, password)
    if (error) throw new Error(friendlyAuthError(error))
    const u = buildUserObj(data.user)
    setUser(u)
    return u
  }

  const loginWithGoogle = async (next) => {
    const { error } = await signInWithGoogle(next)
    if (error) throw new Error(friendlyAuthError(error))
  }

  const resetPassword = async (email) => {
    const { error } = await sendPasswordReset(email)
    if (error) throw new Error(friendlyAuthError(error))
  }

  const setNewPassword = async (password) => {
    const { error } = await updatePassword(password)
    if (error) throw new Error(friendlyAuthError(error))
  }

  const logout = async () => {
    await signOut()
    setUser(null)
  }

  const updateProfile = async (updates) => {
    const { data, error } = await supabase.auth.updateUser({
      data: { name: updates.name, phone: updates.phone },
    })
    if (error) throw new Error(error.message)
    const updated = buildUserObj(data.user)
    setUser(updated)
    return updated
  }

  return (
    <AuthContext.Provider value={{
      user, loading, register, login, loginWithGoogle, resetPassword, setNewPassword, logout, updateProfile,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

// Google puts the name in full_name/name and the photo in avatar_url/picture.
function buildUserObj(supaUser) {
  const meta = supaUser.user_metadata || {}
  return {
    id: supaUser.id,
    email: supaUser.email,
    name: meta.name || meta.full_name || supaUser.email?.split('@')[0] || 'Investor',
    avatar: meta.avatar_url || meta.picture || null,
    phone: meta.phone || '',
    provider: supaUser.app_metadata?.provider || 'email',
    createdAt: supaUser.created_at,
  }
}

export function friendlyAuthError(error) {
  const msg = (error?.message || String(error || '')).toLowerCase()
  if (msg.includes('invalid login credentials')) return 'Wrong email or password.'
  if (msg.includes('email not confirmed')) return 'Please confirm your email first — check your inbox (and spam).'
  if (msg.includes('rate limit')) return 'Too many attempts. Please wait a few minutes and try again.'
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider'))
    return 'Google sign-in is not enabled yet (Supabase → Authentication → Providers → Google).'
  if (msg.includes('password should be')) return 'Password must be at least 6 characters.'
  return error?.message || 'Something went wrong. Please try again.'
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
