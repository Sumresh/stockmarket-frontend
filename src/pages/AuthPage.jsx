import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Eye, EyeOff, Mail, Lock, User, ArrowLeft, CheckCircle2, ShieldCheck, BellRing, LineChart } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { safeNext } from './AuthCallback'
import Logo from '../components/Logo'
import Mascot from '../components/Mascot'

export default function AuthPage() {
  const [params] = useSearchParams()
  const initialMode = params.get('mode') === 'reset' ? 'reset'
    : params.get('tab') === 'register' ? 'register' : 'login'
  const [mode, setMode] = useState(initialMode)   // login | register | forgot | reset
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const { user, login, register, loginWithGoogle, resetPassword, setNewPassword } = useAuth()
  const { showToast } = useNotifications()
  const navigate = useNavigate()
  const next = safeNext(params.get('redirect'))

  useEffect(() => { setMode(initialMode) }, [initialMode])

  // Already signed in → go straight in (except while setting a new password).
  useEffect(() => {
    if (user && mode !== 'reset') navigate(next, { replace: true })
  }, [user, mode, next, navigate])

  const switchMode = (m) => { setMode(m); setError(''); setInfo('') }

  const run = async (fn) => {
    setError(''); setInfo(''); setLoading(true)
    try { await fn() } catch (err) { setError(err.message) } finally { setLoading(false) }
  }

  const handleGoogle = async () => {
    setError(''); setGoogleLoading(true)
    try {
      await loginWithGoogle(next)       // browser navigates away to Google
    } catch (err) {
      setError(err.message)
      setGoogleLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (mode === 'login') return run(async () => {
      await login(email, password)
      showToast('Welcome back!', 'success')
      navigate(next, { replace: true })
    })
    if (mode === 'register') return run(async () => {
      if (password.length < 6) throw new Error('Password must be at least 6 characters.')
      const res = await register({ name, email, password })
      if (res?.emailConfirmationRequired) {
        setInfo(`We sent a confirmation link to ${email}. Click it, then come back and sign in.`)
        setMode('login')
      } else {
        showToast('Account created — welcome to NiftyBuddy!', 'success')
        navigate(next, { replace: true })
      }
    })
    if (mode === 'forgot') return run(async () => {
      await resetPassword(email)
      setInfo(`If an account exists for ${email}, a reset link is on its way. Check your inbox.`)
    })
    if (mode === 'reset') return run(async () => {
      if (password.length < 6) throw new Error('Password must be at least 6 characters.')
      await setNewPassword(password)
      showToast('Password updated.', 'success')
      navigate('/dashboard', { replace: true })
    })
  }

  const titles = {
    login: ['Welcome back', 'Sign in to your portfolio and alerts.'],
    register: ['Create your account', 'Free to start. Takes ten seconds with Google.'],
    forgot: ['Reset your password', "Enter your email and we'll send you a reset link."],
    reset: ['Choose a new password', 'Make it at least 6 characters.'],
  }

  return (
    <div className="auth-shell">
      {/* Left: value proposition (hidden on small screens) */}
      <aside className="auth-aside">
        <Logo size={34} />
        <div style={{ marginTop: 36 }}><Mascot mood="wave" size={72} /></div>
        <h2 style={{ fontSize: '2rem', margin: '22px 0 14px', lineHeight: 1.15 }}>
          Know what your stocks are telling you.
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 32, maxWidth: 420 }}>
          Evidence-based BUY / HOLD / SELL signals for NSE stocks, with alerts when something in your portfolio changes.
        </p>
        {[
          [LineChart, 'Transparent scores', 'Momentum, trend, fundamentals and news — every factor shown.'],
          [BellRing, 'Alerts that matter', 'One email digest when a holding needs attention. No spam.'],
          [ShieldCheck, 'Sign in your way', 'One click with Google, or email and password.'],
        ].map(([Icon, t, d]) => (
          <div key={t} style={{ display: 'flex', gap: 14, marginBottom: 20 }}>
            <div className="icon-chip"><Icon size={18} /></div>
            <div>
              <div style={{ fontWeight: 600 }}>{t}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{d}</div>
            </div>
          </div>
        ))}
      </aside>

      {/* Right: form */}
      <main className="auth-main">
        <div className="auth-card glass-card">
          <div className="auth-mobile-logo"><Logo size={30} /></div>

          {(mode === 'forgot' || mode === 'reset') && (
            <button className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }} onClick={() => switchMode('login')}>
              <ArrowLeft size={14} /> Back to sign in
            </button>
          )}

          <h1 style={{ fontSize: '1.5rem', marginBottom: 6 }}>{titles[mode][0]}</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>{titles[mode][1]}</p>

          {(mode === 'login' || mode === 'register') && (
            <>
              <button type="button" className="btn btn-google btn-block btn-lg" onClick={handleGoogle}
                disabled={googleLoading || loading} id="google-signin">
                <GoogleIcon />
                {googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}
              </button>
              <div className="or-divider"><span>or use email</span></div>
            </>
          )}

          {error && <div className="callout callout-error" style={{ marginBottom: 16 }} role="alert">{error}</div>}
          {info && (
            <div className="callout callout-ok" style={{ marginBottom: 16 }}>
              <CheckCircle2 size={16} color="var(--accent-green)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'register' && (
              <Field icon={User} label="Name">
                <input className="form-input with-icon" value={name} onChange={(e) => setName(e.target.value)}
                  placeholder="Your name" autoComplete="name" required />
              </Field>
            )}
            {mode !== 'reset' && (
              <Field icon={Mail} label="Email">
                <input type="email" className="form-input with-icon" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com" autoComplete="email" required id="auth-email" />
              </Field>
            )}
            {mode !== 'forgot' && (
              <Field icon={Lock} label={mode === 'reset' ? 'New password' : 'Password'}
                extra={mode === 'login' && (
                  <button type="button" className="link-btn" onClick={() => switchMode('forgot')}>Forgot password?</button>
                )}>
                <input type={showPass ? 'text' : 'password'} className="form-input with-icon" style={{ paddingRight: 42 }}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? '••••••••' : 'At least 6 characters'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required id="auth-password" />
                <button type="button" className="input-action" onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </Field>
            )}

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading} style={{ marginTop: 4 }}>
              {loading ? 'Please wait…' : {
                login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Update password',
              }[mode]}
            </button>
          </form>

          {mode === 'login' && (
            <p className="auth-switch">New to NiftyBuddy? <button className="link-btn" onClick={() => switchMode('register')}>Create an account</button></p>
          )}
          {mode === 'register' && (
            <p className="auth-switch">Already have an account? <button className="link-btn" onClick={() => switchMode('login')}>Sign in</button></p>
          )}
          <p style={{ color: 'var(--text-muted)', fontSize: '0.74rem', textAlign: 'center', marginTop: 20 }}>
            NiftyBuddy provides educational signals, not SEBI-registered investment advice.{' '}
            <Link to="/" style={{ color: 'var(--text-secondary)' }}>Home</Link>
          </p>
        </div>
      </main>
    </div>
  )
}

function Field({ icon: Icon, label, extra, children }) {
  return (
    <div className="form-group">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label className="form-label">{label}</label>
        {extra}
      </div>
      <div style={{ position: 'relative' }}>
        <Icon size={16} className="input-icon" />
        {children}
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
