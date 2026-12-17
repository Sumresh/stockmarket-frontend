import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, MessageSquare, RefreshCw, AlertTriangle, Sparkles, Info, ExternalLink, ChevronDown, Star, Newspaper,
} from 'lucide-react'
import { getVerdict } from '../utils/api'
import { useNotifications } from '../contexts/NotificationContext'
import SignalBadge from '../components/SignalBadge'
import ScoreRing, { scoreColor, verdictColor } from '../components/ScoreRing'
import PriceChart from '../components/PriceChart'
import PeersTable from '../components/PeersTable'
import WatchModal from '../components/WatchModal'
import Mascot from '../components/Mascot'

const PILLARS = {
  momentum: ['Momentum', '12-month price strength, vs NIFTY 50'],
  trend: ['Trend', 'Price vs 50/200-day averages'],
  fundamentals: ['Fundamentals', 'Quality, growth, valuation, debt'],
  news: ['News', 'Sentiment of the last 14 days'],
}
const inr = (v) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)

export default function VerdictPage() {
  const { ticker: raw } = useParams()
  const ticker = raw?.toUpperCase()
  const navigate = useNavigate()
  const { addNotification } = useNotifications()
  const [watchOpen, setWatchOpen] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (refresh = false) => {
    setLoading(true)
    setError('')
    try {
      const result = await getVerdict(ticker, refresh)
      setData(result)
      if (!result.cached) {
        addNotification({ type: result.verdict, ticker, message: `${result.verdict} · score ${Math.round(result.score)} · ${result.summary?.slice(0, 90)}` })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [ticker, addNotification])

  useEffect(() => { setData(null); if (ticker) load() }, [ticker]) // eslint-disable-line react-hooks/exhaustive-deps


  return (
    <div className="page">
      <div className="page-container" style={{ maxWidth: 1100 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate(-1)}><ArrowLeft size={14} /> Back</button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to={`/stock/${ticker}`} className="btn btn-ghost btn-sm">Stats & chart</Link>
            <button className="btn btn-ghost btn-sm" onClick={() => setWatchOpen(true)}><Star size={14} /> Watch</button>
            <button className="btn btn-ghost btn-sm" onClick={() => load(true)} disabled={loading}>
              <RefreshCw size={14} style={loading ? { animation: 'spin .8s linear infinite' } : undefined} /> Refresh
            </button>
            <Link to={`/chat/${ticker}`} className="btn btn-primary btn-sm"><MessageSquare size={14} /> Ask AI</Link>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
          <h1 style={{ fontSize: '2.4rem' }}>{ticker}</h1>
          {data && (
            <>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.4rem', fontWeight: 600 }}>{inr(data.price)}</span>
              {data.change_pct != null && (
                <span className={data.change_pct >= 0 ? 'positive' : 'negative'} style={{ fontWeight: 600 }}>
                  {data.change_pct >= 0 ? '▲' : '▼'} {Math.abs(data.change_pct).toFixed(2)}% today
                </span>
              )}
            </>
          )}
        </div>

        {loading && !data && <LoadingCard ticker={ticker} />}

        {error && !loading && (
          <div className="callout callout-error" style={{ padding: 20 }}>
            <AlertTriangle size={20} style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Couldn't analyse {ticker}</div>
              <div>{error}</div>
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 12 }} onClick={() => load()}>Try again</button>
            </div>
          </div>
        )}

        {data && <Analysis data={data} loading={loading} />}
      </div>
      <WatchModal isOpen={watchOpen} onClose={() => setWatchOpen(false)} ticker={ticker} currentPrice={data?.price} />
    </div>
  )
}

function LoadingCard({ ticker }) {
  return (
    <div className="glass-card" style={{ padding: 32, display: 'flex', gap: 24, alignItems: 'center' }}>
      <Mascot mood="thinking" size={64} />
      <div>
        <h3 style={{ marginBottom: 6 }}>Buddy is analysing {ticker}…</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          Pulling 2 years of prices, company fundamentals and the latest news. Usually 10–20 seconds.
        </p>
      </div>
    </div>
  )
}

function Analysis({ data, loading }) {
  const vColor = verdictColor(data.verdict)
  const factorsBy = (p) => data.factors.filter((f) => f.pillar === p)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, opacity: loading ? 0.6 : 1, transition: 'opacity .2s' }}>
      <div className="glass-card verdict-hero" style={{ padding: 28, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 32, alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <ScoreRing score={data.score} color={vColor} />
          <SignalBadge action={data.verdict} size="lg" />
        </div>
        <div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <Chip label="Confidence" value={`${data.confidence}%`} />
            <Chip label="Risk" value={data.risk} color={{ Low: 'var(--accent-green)', Medium: 'var(--accent-yellow)', High: 'var(--accent-red)' }[data.risk]} />
            <Chip label="Horizon" value={data.horizon} />
          </div>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: '0.96rem' }}>{data.summary}</p>
          <div style={{ display: 'flex', gap: 14, marginTop: 10, fontSize: '0.75rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', gap: 5, alignItems: 'center' }}>
              {data.summary_source === 'ai' ? <><Sparkles size={12} /> AI-written summary</> : <><Info size={12} /> Rule-based summary</>}
            </span>
            <span>Prices as of {data.price_date}</span>
            {data.cached && <span>Cached · refresh for latest</span>}
          </div>
          {data.guards?.map((g) => (
            <div key={g} className="callout callout-warn" style={{ marginTop: 12 }}><AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} color="var(--accent-yellow)" />{g}</div>
          ))}
          {!data.ai_enabled && (
            <div className="callout callout-info" style={{ marginTop: 12 }}>
              <Sparkles size={15} style={{ flexShrink: 0, marginTop: 2 }} color="var(--accent-blue)" />
              <span>Add a Cohere API key in <Link to="/settings">Settings</Link> for AI news analysis, written summaries and the AI chat.</span>
            </div>
          )}
        </div>
      </div>

      <Card title="Price chart">
        <PriceChart ticker={data.ticker} height={300} refLines={[
          { y: data.levels.stop_loss, label: 'Stop', color: '#f87171' },
          { y: data.levels.target, label: 'Target', color: '#34d399' },
        ]} />
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        <Card title="What drives the score">
          {Object.entries(PILLARS).map(([key, [label, desc]]) => {
            const p = data.pillars[key]
            return (
              <div className="pillar-row" key={key} title={desc}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{label}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{Math.round(p.weight * 100)}% weight</div>
                </div>
                <div className="meter"><span style={{ width: `${p.score ?? 0}%`, background: scoreColor(p.score) }} /></div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, textAlign: 'right', color: p.available ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                  {p.available ? p.score : 'n/a'}
                </div>
              </div>
            )
          })}
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 14 }}>
            BUY at 62+, SELL at 40 or below. Pillars without data are left out and the rest re-weighted.
          </p>
        </Card>

        <Card title="Key levels">
          <div className="kv-grid">
            <KV label="Stop-loss (2× ATR)" value={inr(data.levels.stop_loss)} color="var(--accent-red)" />
            <KV label="Target (3× ATR)" value={inr(data.levels.target)} color="var(--accent-green)" />
            <KV label="20-day support" value={inr(data.levels.support)} />
            <KV label="20-day resistance" value={inr(data.levels.resistance)} />
            <KV label="52-week high" value={inr(data.levels.high_52w)} />
            <KV label="52-week low" value={inr(data.levels.low_52w)} />
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 12 }}>
            ATR (average daily range) is {inr(data.levels.atr)} — stops tighter than ~1 ATR tend to get hit by normal noise.
          </p>
        </Card>
      </div>

      <Card title="Every factor behind the score">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '8px 28px' }}>
          {Object.keys(PILLARS).map((p) => factorsBy(p).length > 0 && (
            <div key={p}>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', margin: '8px 0 4px' }}>{PILLARS[p][0]}</div>
              <table className="factor-table"><tbody>
                {factorsBy(p).map((f) => (
                  <tr key={f.name}>
                    <td style={{ width: 14 }}><span className="factor-dot" style={{ background: scoreColor(f.score) }} /></td>
                    <td>
                      <div>{f.name}</div>
                      {f.note && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{f.note}</div>}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>{f.display}</td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          ))}
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        <Card title="Entry timing" subtitle="Context only — these don't change the score">
          {data.timing?.map((t) => (
            <div key={t.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <div style={{ fontSize: '0.88rem' }}>{t.name}</div>
                {t.note && <div style={{ fontSize: '0.75rem', color: t.tone === 'caution' ? 'var(--accent-yellow)' : 'var(--text-muted)' }}>{t.note}</div>}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>{t.display}</div>
            </div>
          ))}
        </Card>

        <Card title="Fundamentals" subtitle={data.pillars.fundamentals.available ? 'From screener.in' : 'Not available (ETF / index fund / new listing)'}>
          {data.pillars.fundamentals.available && (
            <>
              <div className="kv-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))' }}>
                <KV label="P/E" value={data.fundamentals.pe ?? '—'} />
                <KV label="ROE" value={data.fundamentals.roe != null ? `${data.fundamentals.roe}%` : '—'} />
                <KV label="ROCE" value={data.fundamentals.roce != null ? `${data.fundamentals.roce}%` : '—'} />
                <KV label="Debt / equity" value={data.fundamentals.debtToEquity ?? '—'} />
              </div>
              <ProsCons pros={data.fundamentals.pros} cons={data.fundamentals.cons} />
            </>
          )}
        </Card>
      </div>

      {data.fundamentals?.peers?.length > 0 && (
        <Card title="Similar stocks" subtitle={`Other companies in ${data.fundamentals.industry || data.fundamentals.sector || 'the same industry'} — click one to compare`}>
          <PeersTable peers={data.fundamentals.peers} />
        </Card>
      )}

      <Card title="News" subtitle={newsSubtitle(data.news)}>
        {data.news.material_event && (
          <div className={`callout ${data.news.material_event.direction === 'negative' ? 'callout-error' : 'callout-ok'}`} style={{ marginBottom: 12 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span><b>Material event:</b> {data.news.material_event.type} — {data.news.material_event.headline}</span>
          </div>
        )}
        {data.news.key_points?.length > 0 && (
          <ul style={{ paddingLeft: 18, color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: 12 }}>
            {data.news.key_points.map((k) => <li key={k}>{k}</li>)}
          </ul>
        )}
        {data.news.headlines?.length ? data.news.headlines.map((h) => (
          <a key={h.url || h.title} href={h.url} target="_blank" rel="noopener noreferrer"
            style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
            <span style={{ fontSize: '0.88rem' }}><Newspaper size={13} style={{ marginRight: 8, color: 'var(--text-muted)', verticalAlign: '-2px' }} />{h.title}</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              {h.source} · {h.publishedAt ? new Date(h.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''} <ExternalLink size={11} />
            </span>
          </a>
        )) : <div className="empty-state">No recent news found.</div>}
      </Card>

      <Methodology />

      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>{data.disclaimer}</p>
    </div>
  )
}

function newsSubtitle(n) {
  if (!n.fresh_count) return 'No articles in the last 14 days — news is left out of the score'
  const s = n.sentiment ?? 0
  const mood = s > 0.15 ? 'positive' : s < -0.15 ? 'negative' : 'mixed / neutral'
  return `${n.fresh_count} recent article${n.fresh_count > 1 ? 's' : ''} · sentiment ${mood} (${s >= 0 ? '+' : ''}${s}) · ${n.method === 'ai' ? 'AI-rated' : 'keyword-rated'}`
}

function ProsCons({ pros = [], cons = [] }) {
  if (!pros.length && !cons.length) return null
  return (
    <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.84rem' }}>
      {pros.map((p) => <div key={p} style={{ color: 'var(--text-secondary)' }}><span className="positive">＋</span> {p}</div>)}
      {cons.map((c) => <div key={c} style={{ color: 'var(--text-secondary)' }}><span className="negative">－</span> {c}</div>)}
    </div>
  )
}

function Methodology() {
  const [open, setOpen] = useState(false)
  return (
    <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
      <button onClick={() => setOpen(!open)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 22px', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', font: 'inherit', fontWeight: 600, textAlign: 'left' }}>
        <span><Info size={15} style={{ verticalAlign: '-2px', marginRight: 8 }} />How this score is calculated — and how reliable it is</span>
        <ChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s', flexShrink: 0 }} />
      </button>
      {open && (
        <div style={{ padding: '0 22px 20px', color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.7 }}>
          <p>Four pillars are each scored 0–100 from measurable data, then combined: <b>Momentum 30%</b> (12-month return excluding the last month, absolute and vs NIFTY 50), <b>Trend 15%</b> (price vs 200-day average, 50 vs 200-day), <b>Fundamentals 40%</b> (ROE, ROCE, 3-year sales and profit growth, P/E and P/E-to-growth, debt) and <b>News 15%</b> (sentiment of the last two weeks, plus a check for material events like fraud or regulatory action).</p>
          <p style={{ marginTop: 10 }}>The rules are fixed, so the same data always gives the same answer. The AI only reads the news and writes the summary — it never picks the verdict.</p>
          <p style={{ marginTop: 10 }}><b>Honest track record:</b> in a 5-year backtest on NIFTY 50 stocks, short-term indicators (RSI, MACD, moving-average crossovers) had no measurable power to predict the next three months, so they're shown only as timing notes. Stocks flagged BUY on price signals beat NIFTY by about 1.3% over the next 3 months, versus 0.8% for SELL — a small edge with a 53% hit rate that varied year to year. Treat this as a disciplined second opinion, not a forecast.</p>
        </div>
      )}
    </div>
  )
}

function Card({ title, subtitle, children }) {
  return (
    <div className="glass-card" style={{ padding: 22 }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ fontSize: '1rem' }}>{title}</h3>
        {subtitle && <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>{subtitle}</div>}
      </div>
      {children}
    </div>
  )
}

function Chip({ label, value, color }) {
  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 10, padding: '7px 12px' }}>
      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{label}</div>
      <div style={{ fontWeight: 600, color: color || 'var(--text-primary)', fontSize: '0.92rem' }}>{value}</div>
    </div>
  )
}

function KV({ label, value, color }) {
  return (
    <div className="kv">
      <div className="kv-label">{label}</div>
      <div className="kv-value" style={color ? { color } : undefined}>{value}</div>
    </div>
  )
}
