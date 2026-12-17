import { useState, useEffect } from 'react'
import { User, Bell, Key, Save, Check, Eye, EyeOff, Send, Mail, MessageCircle, ExternalLink, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { getSettings, saveSettings, sendTestNotification } from '../utils/api'
import { Avatar } from '../components/Navbar'
import { MascotLoader } from '../components/Mascot'

const CHANNELS = [
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'both', label: 'Both', icon: Bell },
]

export default function SettingsPage() {
  const { user, updateProfile } = useAuth()
  const { showToast } = useNotifications()

  const [name, setName] = useState(user?.name || '')
  const [channel, setChannel] = useState('email')
  const [emailTo, setEmailTo] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [cohereKey, setCohereKey] = useState('')
  const [newsKey, setNewsKey] = useState('')
  const [serverEmailReady, setServerEmailReady] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)

  useEffect(() => {
    getSettings()
      .then((s) => {
        setChannel(s.notify_channel || 'email')
        setEmailTo(s.notify_email_to || '')
        setWhatsapp(s.notify_whatsapp_to || '')
        setCohereKey(s.cohere_api_key || '')
        setNewsKey(s.news_api_key || '')
        setServerEmailReady(s.server_email_ready !== false)
      })
      .catch((e) => showToast(`Couldn't load settings: ${e.message}`, 'error'))
      .finally(() => setLoading(false))
  }, [showToast])

  const handleSave = async (e) => {
    e?.preventDefault()
    setSaving(true)
    try {
      if (name !== user?.name) await updateProfile({ name, phone: user?.phone })
      const payload = { notify_channel: channel, notify_email_to: emailTo, notify_whatsapp_to: whatsapp }
      // Masked values ("abcd...wxyz") mean "unchanged" — only send keys the user actually typed.
      if (cohereKey && !cohereKey.includes('...')) payload.cohere_api_key = cohereKey.trim()
      if (newsKey && !newsKey.includes('...')) payload.news_api_key = newsKey.trim()
      const res = await saveSettings(payload)
      setCohereKey(res.settings?.cohere_api_key || cohereKey)
      setNewsKey(res.settings?.news_api_key || newsKey)
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      showToast('Settings saved', 'success')
      return true
    } catch (err) {
      showToast(err.message, 'error')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      if (!(await handleSave())) return
      setTestResult(await sendTestNotification())
    } catch (err) {
      setTestResult({ ok: false, results: [{ channel, ok: false, error: err.message }] })
    } finally {
      setTesting(false)
    }
  }

  if (loading) return <div style={{ display: 'grid', placeItems: 'center', height: '60vh' }}><MascotLoader text="Loading your settings…" /></div>

  return (
    <div className="page">
      <form className="page-container" style={{ maxWidth: 780 }} onSubmit={handleSave}>
        <div className="page-header">
          <div>
            <div className="section-heading">Account</div>
            <h1 className="page-title">Settings</h1>
            <p className="page-subtitle">Your profile, where alerts go, and optional AI keys.</p>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saved ? <><Check size={16} /> Saved</> : <><Save size={16} /> {saving ? 'Saving…' : 'Save changes'}</>}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Profile */}
          <Section icon={User} title="Profile">
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 18 }}>
              <Avatar user={user} size={52} />
              <div>
                <div style={{ fontWeight: 600 }}>{user?.email}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Signed in with {user?.provider === 'google' ? 'Google' : 'email & password'}
                </div>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Display name</label>
              <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </div>
          </Section>

          {/* Alerts */}
          <Section icon={Bell} title="Alerts" subtitle="During market hours we check your portfolio and watchlist every 15 minutes and send one digest when something needs attention. The same alert isn't repeated within 20 hours.">
            {!serverEmailReady && (
              <div className="callout callout-warn" style={{ marginBottom: 16 }}>
                <AlertTriangle size={16} color="var(--accent-yellow)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>Email sending isn't configured on the server yet (SMTP_USER / SMTP_PASS). Alerts can't be emailed until it is.</span>
              </div>
            )}
            <label className="form-label">Send alerts by</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '8px 0 18px' }}>
              {CHANNELS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" onClick={() => setChannel(id)} style={{
                  padding: '14px 10px', borderRadius: 12, cursor: 'pointer', font: 'inherit', fontWeight: 600, fontSize: '0.88rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  border: `1px solid ${channel === id ? 'var(--accent-green)' : 'var(--border-color)'}`,
                  background: channel === id ? 'var(--accent-green-dim)' : 'var(--bg-surface)',
                  color: channel === id ? 'var(--accent-green)' : 'var(--text-secondary)',
                }}>
                  <Icon size={16} /> {label}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              {channel !== 'whatsapp' && (
                <div className="form-group">
                  <label className="form-label">Email address</label>
                  <input type="email" className="form-input" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder={user?.email} />
                  <span className="form-hint">Leave empty to use {user?.email}</span>
                </div>
              )}
              {channel !== 'email' && (
                <div className="form-group">
                  <label className="form-label">WhatsApp number</label>
                  <input type="tel" className="form-input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+91 98765 43210" />
                  <span className="form-hint">Uses the Twilio WhatsApp sandbox — you must join it first.</span>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost" onClick={handleTest} disabled={testing}>
                <Send size={15} /> {testing ? 'Sending…' : 'Send test alert'}
              </button>
              <span className="form-hint">Saves your settings, then sends a test so you know alerts will arrive.</span>
            </div>
            {testResult && <TestResult result={testResult} />}
          </Section>

          {/* Keys */}
          <Section icon={Key} title="AI keys (optional)" subtitle="Analysis and alerts work without any keys. A Cohere key adds AI news reading, written summaries and the AI chat. NewsAPI adds one more news source.">
            <KeyField label="Cohere API key" value={cohereKey} onChange={setCohereKey} placeholder="Paste your Cohere key"
              link="https://dashboard.cohere.com/api-keys" linkLabel="Get a free key" />
            <div style={{ height: 16 }} />
            <KeyField label="NewsAPI key" value={newsKey} onChange={setNewsKey} placeholder="Paste your NewsAPI key"
              link="https://newsapi.org/register" linkLabel="Get a free key" />
            <p className="form-hint" style={{ marginTop: 14 }}>
              Keys are stored on our server and only ever shown masked. To replace one, clear the field and paste the new key.
            </p>
          </Section>
        </div>
      </form>
    </div>
  )
}

function TestResult({ result }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
      {(result.results || []).map((r, i) => (
        <div key={i} className={`callout ${r.ok ? 'callout-ok' : 'callout-error'}`}>
          {r.ok ? <CheckCircle2 size={16} color="var(--accent-green)" style={{ flexShrink: 0, marginTop: 2 }} />
            : <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />}
          <span>
            {r.ok ? `Test ${r.channel} sent${r.channel === 'email' && result.sent_to ? ` to ${result.sent_to}` : ''}. Check your inbox (and spam folder).`
              : <><b>{r.channel} failed:</b> {r.error}</>}
          </span>
        </div>
      ))}
    </div>
  )
}

function KeyField({ label, value, onChange, placeholder, link, linkLabel }) {
  const [show, setShow] = useState(false)
  const masked = value?.includes('...')
  return (
    <div className="form-group">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <label className="form-label">{label}</label>
        <a href={link} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.78rem' }}>{linkLabel} <ExternalLink size={11} /></a>
      </div>
      <div style={{ position: 'relative' }}>
        <input type={show || masked ? 'text' : 'password'} className="form-input" style={{ fontFamily: 'var(--font-code)', fontSize: '0.84rem', paddingRight: 42 }}
          value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
        {!masked && value && (
          <button type="button" className="input-action" onClick={() => setShow(!show)} aria-label="Show key">
            {show ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
      </div>
      {masked && <span className="form-hint" style={{ color: 'var(--accent-green)' }}><Check size={11} /> Saved</span>}
    </div>
  )
}

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="glass-card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 18 }}>
        <div className="icon-chip"><Icon size={17} /></div>
        <div>
          <h2 style={{ fontSize: '1.05rem' }}>{title}</h2>
          {subtitle && <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: 3, lineHeight: 1.55 }}>{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
