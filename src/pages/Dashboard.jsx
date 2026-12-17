import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Zap, Briefcase, ArrowRight, ChevronRight, Plus, History, Wallet, TrendingUp, PieChart } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { getPortfolio, getVerdict, getStockPrices, getDecisionLog } from '../utils/api'
import SignalBadge from '../components/SignalBadge'
import StockSearch from '../components/StockSearch'
import ScoreRing, { verdictColor } from '../components/ScoreRing'
import Mascot, { MascotSay, MascotDots } from '../components/Mascot'

const inr = (v, d = 0) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })}`

export default function Dashboard() {
  const { user } = useAuth()
  const { addNotification, showToast } = useNotifications()
  const navigate = useNavigate()

  const [holdings, setHoldings] = useState([])
  const [prices, setPrices] = useState({})
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [ticker, setTicker] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [quick, setQuick] = useState(null)

  useEffect(() => {
    (async () => {
      try {
        const [p, l] = await Promise.all([getPortfolio(), getDecisionLog(30).catch(() => ({ log: [] }))])
        const hs = p.holdings || []
        setHoldings(hs)
        setLog(l.log || [])
        if (hs.length) setPrices(await getStockPrices(hs.map((h) => h.ticker)))
      } catch (e) {
        showToast(e.message, 'error')
      } finally {
        setLoading(false)
      }
    })()
  }, [showToast])

  const totals = useMemo(() => {
    let invested = 0, value = 0, dayChange = 0, priced = 0
    holdings.forEach((h) => {
      const q = prices[h.ticker]
      invested += h.quantity * h.avg_buy_price
      if (q) {
        priced++
        value += h.quantity * q.price
        dayChange += h.quantity * (q.price - q.prev_close)
      } else {
        value += h.quantity * h.avg_buy_price
      }
    })
    return { invested, value, pnl: value - invested, pnlPct: invested ? ((value - invested) / invested) * 100 : 0, dayChange, priced }
  }, [holdings, prices])

  const analyze = async (e) => {
    e?.preventDefault()
    const t = ticker.trim().toUpperCase()
    if (!t) return
    setAnalyzing(true)
    setQuick(null)
    try {
      const data = await getVerdict(t)
      setQuick(data)
      addNotification({ type: data.verdict, ticker: t, message: `${data.verdict} · score ${Math.round(data.score)}` })
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setAnalyzing(false)
    }
  }

  const latestChecks = useMemo(() => {
    const seen = new Set()
    return log.filter((r) => !seen.has(r.ticker) && seen.add(r.ticker)).slice(0, 6)
  }, [log])

  return (
    <div className="page dashboard-page">
      <div className="page-container">
        <div className="page-header">
          <div>
            <div className="section-heading">Dashboard</div>
            <h1 className="page-title">Good {greeting()}, {user?.name?.split(' ')[0]}</h1>
            <p className="page-subtitle">Your portfolio at a glance.</p>
          </div>
          {!loading && (
            <MascotSay compact size={40} mood={!holdings.length ? 'wave' : totals.dayChange >= 0 ? 'happy' : 'concerned'}
              style={{ flex: '1 1 260px', maxWidth: 420 }}
              title={!holdings.length ? "Let's get started!" : totals.dayChange >= 0 ? 'Nice day so far' : 'A red day. Stay calm'}>
              {!holdings.length ? 'Import your holdings and I\'ll start watching them.'
                : totals.dayChange >= 0 ? `Your stocks are up ${inr(totals.dayChange)} today.`
                : `Down ${inr(Math.abs(totals.dayChange))} today. Short-term dips are normal; check the signals, not the noise.`}
            </MascotSay>
          )}
          <Link to="/portfolio" className="btn btn-ghost btn-sm"><Briefcase size={14} /> Manage portfolio</Link>
        </div>

        {/* Stats */}
        <div className="grid-stats" style={{ marginBottom: 24 }}>
          <Stat icon={Wallet} label="Current value" value={inr(totals.value)} loading={loading}
            sub={totals.priced < holdings.length && holdings.length ? 'some prices unavailable' : `${holdings.length} holdings`} />
          <Stat icon={TrendingUp} label="Today" loading={loading}
            value={`${totals.dayChange >= 0 ? '+' : '−'}${inr(Math.abs(totals.dayChange))}`}
            tone={totals.dayChange >= 0 ? 'positive' : 'negative'} />
          <Stat icon={PieChart} label="Total P&L" loading={loading}
            value={`${totals.pnl >= 0 ? '+' : '−'}${inr(Math.abs(totals.pnl))}`}
            sub={`${totals.pnlPct >= 0 ? '+' : ''}${totals.pnlPct.toFixed(2)}% on ${inr(totals.invested)}`}
            tone={totals.pnl >= 0 ? 'positive' : 'negative'} />
          <Stat icon={History} label="Last automatic check" loading={loading}
            value={log[0] ? timeAgo(log[0].ran_at) : '—'} sub={log[0] ? `${latestChecks.length} stocks checked` : 'Runs every 15 min in market hours'} />
        </div>

        <div className="dashboard-main-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.25fr) minmax(0,1fr)', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Quick analysis */}
            <div className="glass-card" style={{ padding: 22 }}>
              <h2 style={{ fontSize: '1.05rem', marginBottom: 4 }}>Analyse any stock</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 14 }}>Momentum, trend, fundamentals and news in one score.</p>
              <form onSubmit={analyze} style={{ display: 'flex', gap: 10 }} className="quick-analyze-form">
                <div style={{ flex: 1 }}>
                  <StockSearch id="quick-ticker-input" value={ticker} onChange={setTicker}
                    onSelect={(s) => setTicker(s.symbol)} placeholder="Search e.g. TCS, Reliance, HDFC Bank" />
                </div>
                <button type="submit" className="btn btn-primary" disabled={analyzing}>
                  {analyzing ? <MascotDots size={6} /> : <Zap size={15} />} Analyse
                </button>
              </form>
              {analyzing && <MascotSay mood="thinking" size={36} compact style={{ marginTop: 14 }}>Crunching 2 years of prices, fundamentals and news…</MascotSay>}
              {quick && !analyzing && (
                <div style={{ display: 'flex', gap: 20, alignItems: 'center', marginTop: 18, padding: 16, background: 'var(--bg-surface)', borderRadius: 12, border: '1px solid var(--border-color)' }}>
                  <ScoreRing score={quick.score} size={92} stroke={8} color={verdictColor(quick.verdict)} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.1rem' }}>{quick.ticker}</span>
                      <SignalBadge action={quick.verdict} />
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{quick.confidence}% conf · {quick.risk} risk</span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: 1.55 }}>{quick.summary}</p>
                    <button className="link-btn" style={{ marginTop: 8 }} onClick={() => navigate(`/verdict/${quick.ticker}`)}>
                      Full analysis <ChevronRight size={13} style={{ verticalAlign: '-2px' }} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Holdings */}
            <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 22px' }}>
                <h2 style={{ fontSize: '1.05rem' }}>Holdings</h2>
                <Link to="/portfolio" className="link-btn">View all <ArrowRight size={13} style={{ verticalAlign: '-2px' }} /></Link>
              </div>
              {loading ? (
                <div style={{ padding: '0 22px 22px', display: 'grid', gap: 10 }}>
                  {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 44, borderRadius: 8 }} />)}
                </div>
              ) : holdings.length === 0 ? (
                <div className="empty-state">
                  <Mascot mood="wave" size={56} />
                  <div>No holdings yet. Import a file from any broker, or add stocks one by one.</div>
                  <Link to="/portfolio" className="btn btn-primary btn-sm"><Plus size={14} /> Add holdings</Link>
                </div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>Stock</th><th style={{ textAlign: 'right' }}>Price</th><th style={{ textAlign: 'right' }}>Today</th><th style={{ textAlign: 'right' }}>P&L</th></tr></thead>
                  <tbody>
                    {holdings.slice(0, 7).map((h) => {
                      const q = prices[h.ticker]
                      const pnlPct = q ? ((q.price - h.avg_buy_price) / h.avg_buy_price) * 100 : null
                      return (
                        <tr key={h.ticker} style={{ cursor: 'pointer' }} onClick={() => navigate(`/verdict/${h.ticker}`)}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{h.ticker}</div>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{h.quantity} @ {inr(h.avg_buy_price, 2)}</div>
                          </td>
                          <td style={{ textAlign: 'right' }}>{q ? inr(q.price, 2) : '—'}</td>
                          <td style={{ textAlign: 'right' }} className={q ? (q.change_pct >= 0 ? 'positive' : 'negative') : ''}>
                            {q ? `${q.change_pct >= 0 ? '+' : ''}${q.change_pct.toFixed(2)}%` : '—'}
                          </td>
                          <td style={{ textAlign: 'right' }} className={pnlPct == null ? '' : pnlPct >= 0 ? 'positive' : 'negative'}>
                            {pnlPct == null ? '—' : `${pnlPct >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%`}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="glass-card" style={{ padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ fontSize: '1.05rem' }}>Latest automatic checks</h2>
                <Link to="/decision-log" className="link-btn">History <ArrowRight size={13} style={{ verticalAlign: '-2px' }} /></Link>
              </div>
              {latestChecks.length === 0 ? (
                <div className="empty-state" style={{ padding: '20px 0' }}>
                  <Mascot mood="sleepy" size={44} />
                  <div style={{ fontSize: '0.86rem' }}>No checks yet. They run every 15 minutes in market hours — or press “Check now” on the Portfolio page.</div>
                </div>
              ) : latestChecks.map((r) => {
                const v = r.rag_verdict || {}
                return (
                  <Link key={r.id || r.ticker} to={`/verdict/${r.ticker}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                    <span style={{ width: 3, alignSelf: 'stretch', borderRadius: 3, background: r.error ? 'var(--accent-red)' : verdictColor(v.verdict) }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{r.ticker}</div>
                      <div style={{ fontSize: '0.74rem', color: r.error ? 'var(--accent-red)' : 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.error ? r.error : r.alert_type ? `${r.alert_type.replace(/_/g, ' ').toLowerCase()}${r.notified ? ' · emailed' : ''}` : 'no alert needed'}
                      </div>
                    </div>
                    {v.score != null && <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{Math.round(v.score)}</span>}
                    {v.verdict && <SignalBadge action={v.verdict} />}
                  </Link>
                )
              })}
            </div>

            <div className="glass-card" style={{ padding: 22 }}>
              <h2 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Get the most out of NiftyBuddy</h2>
              {[
                [holdings.length > 0, 'Add your holdings', '/portfolio'],
                [false, 'Send yourself a test alert', '/settings'],
                [false, 'Add stocks you want to buy to your watchlist', '/wishlist'],
              ].map(([done, label, to]) => (
                <Link key={label} to={to} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', color: done ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: done ? 'line-through' : 'none', fontSize: '0.9rem' }}>
                  <span style={{ width: 18, height: 18, borderRadius: 99, border: `2px solid ${done ? 'var(--accent-green)' : 'var(--border-strong)'}`, background: done ? 'var(--accent-green)' : 'transparent', flexShrink: 0 }} />
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Stat({ icon: Icon, label, value, sub, tone, loading }) {
  return (
    <div className="glass-card stat-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="stat-label">{label}</span>
        <Icon size={16} color="var(--text-muted)" />
      </div>
      {loading ? <div className="skeleton" style={{ height: 30, width: '70%', borderRadius: 6 }} />
        : <div className={`stat-value ${tone || ''}`} style={{ fontSize: '1.5rem' }}>{value}</div>}
      {sub && !loading && <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'
}

function timeAgo(ts) {
  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  if (h < 24) return `${h} h ago`
  return `${Math.round(h / 24)} d ago`
}
