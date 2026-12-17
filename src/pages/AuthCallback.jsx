import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../utils/supabase'
import Mascot from '../components/Mascot'

/**
 * Landing route for Google sign-in and email links (/auth/callback).
 * Supabase JS exchanges the ?code=… for a session automatically
 * (detectSessionInUrl); we just wait for that, surface any error the
 * provider returned, and send the user on to where they were going.
 */
export default function AuthCallback() {
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const next = safeNext(query.get('next'))
    const providerError = query.get('error_description') || hash.get('error_description')

    if (providerError) {
      setError(providerError.replace(/\+/g, ' '))
      return
    }

    let done = false
    const finish = (session) => {
      if (done || !session) return
      done = true
      navigate(next, { replace: true })
    }

    supabase.auth.getSession().then(({ data: { session }, error: err }) => {
      if (err) setError(err.message)
      else finish(session)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => finish(session))
    const timer = setTimeout(() => {
      if (!done) setError('Sign-in did not complete. Please try again — and use the same browser you started in.')
    }, 12000)
    return () => { subscription.unsubscribe(); clearTimeout(timer) }
  }, [navigate])

  return (
    <div style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      {error ? (
        <div className="glass-card" style={{ maxWidth: 440, padding: 28, textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.2rem', marginBottom: 10 }}>Sign-in failed</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20 }}>{error}</p>
          <button className="btn btn-primary" onClick={() => navigate('/auth', { replace: true })}>Back to sign in</button>
        </div>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}><Mascot mood="thinking" size={56} /></div>
          <p style={{ color: 'var(--text-muted)' }}>Signing you in…</p>
        </div>
      )}
    </div>
  )
}

// Only allow in-app paths (prevents open redirects via ?next=https://evil.example).
export function safeNext(next) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
}
