import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Star, Zap, MessageSquare, BellRing, ExternalLink, Search, Clock, TrendingUp, Building2, Layers, Pencil,
} from 'lucide-react'
import { getStockProfile, getVerdict, getWishlist } from '../utils/api'
import StockSearch from '../components/StockSearch'
import PriceChart from '../components/PriceChart'
import PeersTable, { fmtCr } from '../components/PeersTable'
import WatchModal from '../components/WatchModal'
import SignalBadge from '../components/SignalBadge'
import ScoreRing, { scoreColor, verdictColor } from '../components/ScoreRing'
import Mascot from '../components/Mascot'

const POPULAR = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'SBIN', 'BHARTIARTL', 'ITC', 'LT', 'HINDUNILVR', 'BAJFINANCE', 'MARUTI']
const RECENT_KEY = 'nb_recent_stocks'
const inr = (v, d = 2) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: d })}`)

function rememberRecent(t) {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter((x) => x !== t)
    localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...list].slice(0, 8)))
  } catch { /* storage unavailable */ }
}
const getRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] } }

export default function StockPage() {
  const { ticker: raw } = useParams()
  const ticker = raw?.toUpperCase()
  return ticker ? <StockDetail key={ticker} ticker={ticker} /> : <StockHome />
}

/* ─────────────── /stock — search home ─────────────── */
function StockHome() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [watch, setWatch] = useState([])
  const recent = getRecent()
  useEffect(() => { getWishlist().then((d) => setWatch(d.wishlist || [])).catch(() => {}) }, [])

  return (
    <div className="page">
      <div className="page-container" style={{ maxWidth: 900 }}>
        <div style={{ textAlign: 'center', padding: '28px 0 26px' }}>
          <div className="section-heading" style={{ justifyContent: 'center' }}>Stock explorer</div>
          <h1 className="page-title" style={{ fontSize: '2.1rem' }}>Look up any NSE stock</h1>
          <p className="page-subtitle">Interactive chart, key stats, growth, similar companies, our score and the latest news — in one place.</p>
          <div style={{ maxWidth: 560, margin: '22px auto 0' }}>
            <StockSearch id="explore-search" value={q} onChange={setQ} onSelect={(s) => navigate(`/stock/${s.symbol}`)}
              placeholder="Search by name or symbol — e.g. Infosys, TATAMOTORS" autoFocus />
          </div>
        </div>
        {recent.length > 0 && <ChipRow icon={Clock} title="Recently viewed" items={recent} />}
        {watch.length > 0 && <ChipRow icon={Star} title="Your watchlist" items={watch.map((w) => w.ticker)} />}
        <ChipRow icon={TrendingUp} title="Popular" items={POPULAR} />
      </div>
    </div>
  )
}

function ChipRow({ icon: Icon, title, items }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 10 }}>
        <Icon size={14} /> {title}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {items.map((t) => <Link key={t} to={`/stock/${t}`} className="chip-link">{t}</Link>)}
      </div>
    </div>
  )
}

/* ─────────────── /stock/:ticker ─────────────── */
function StockDetail({ ticker }) {
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [analysisErr, setAnalysisErr] = useState('')
  const [watchItem, setWatchItem] = useState(null)
  const [watchedSet, setWatchedSet] = useState(new Set())
  const [modal, setModal] = useState(null) // {ticker, price, item}
  const [q, setQ] = useState('')

  useEffect(() => {
    rememberRecent(ticker)
    getStockProfile(ticker).then(setProfile).catch((e) => setError(e.message))
    getVerdict(ticker).then(setAnalysis).catch((e) => setAnalysisErr(e.message))
    getWishlist().then((d) => {
      const list = d.wishlist || []
      setWatchItem(list.find((w) => w.ticker === ticker) || null)
      setWatchedSet(new Set(list.map((w) => w.ticker)))
    }).catch(() => {})
  }, [ticker])

  const f = profile?.fundamentals || {}
  const quote = profile?.quote
  const price = quote?.price ?? f.currentPrice

  const refLines = useMemo(() => {
    if (!watchItem) return []
    return [
      { y: watchItem.watch_price, label: 'Marked', color: '#a5b1c2' },
      { y: watchItem.target_price, label: 'Alert ↓', color: '#f87171' },
      { y: watchItem.alert_above, label: 'Alert ↑', color: '#34d399' },
    ]
  }, [watchItem])

  const onSaved = (item) => {
    if (item.ticker === ticker) setWatchItem(item)
    setWatchedSet(new Set([...watchedSet, item.ticker]))
  }

  if (error) {
    return (
      <div className="page"><div className="page-container" style={{ maxWidth: 700 }}>
        <div className="callout callout-error" style={{ padding: 20 }}>{error}</div>
        <Link to="/stock" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}><Search size={14} /> Search another stock</Link>
      </div></div>
    )
  }

  const sinceMarked = watchItem?.watch_price && price ? ((price / watchItem.watch_price - 1) * 100) : null

  return (
    <div className="page">
      <div className="page-container" style={{ maxWidth: 1200 }}>
        <div style={{ maxWidth: 420, marginBottom: 20 }}>
          <StockSearch id="stock-page-search" value={q} onChange={setQ}
            onSelect={(s) => { setQ(''); navigate(`/stock/${s.symbol}`) }} placeholder="Search another stock…" />
        </div>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 22 }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
              NSE: <span style={{ fontFamily: 'var(--font-code)' }}>{ticker}</span>
              {f.sector && <> · {f.sector}{f.industry && f.industry !== f.sector ? ` › ${f.industry}` : ''}</>}
            </div>
            <h1 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.3rem)' }}>{f.name || ticker}</h1>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginTop: 6, flexWrap: 'wrap' }}>
              {profile ? (
                <>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.8rem', fontWeight: 700 }}>{inr(price)}</span>
                  {quote && (
                    <span className={quote.change_pct >= 0 ? 'positive' : 'negative'} style={{ fontWeight: 600 }}>
                      {quote.change_pct >= 0 ? '▲' : '▼'} {inr(Math.abs(price - quote.prev_close))} ({Math.abs(quote.change_pct).toFixed(2)}%) today
                    </span>
                  )}
                </>
              ) : <div className="skeleton" style={{ width: 220, height: 34, borderRadius: 8 }} />}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setModal({ ticker, price, item: watchItem })} disabled={!profile}>
              {watchItem ? <><Pencil size={14} /> Edit alerts</> : <><Star size={14} /> Watch & set alerts</>}
            </button>
            <Link to={`/verdict/${ticker}`} className="btn btn-ghost btn-sm"><Zap size={14} /> Full analysis</Link>
            <Link to={`/chat/${ticker}`} className="btn btn-primary btn-sm"><MessageSquare size={14} /> Ask AI</Link>
          </div>
        </div>

        {watchItem && (
          <div className="callout callout-info" style={{ marginBottom: 18 }}>
            <BellRing size={15} color="var(--accent-blue)" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              Watching since {watchItem.watched_at ? new Date(watchItem.watched_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'earlier'}
              {watchItem.watch_price && <> at <b>{inr(watchItem.watch_price)}</b></>}
              {sinceMarked != null && <> — <span className={sinceMarked >= 0 ? 'positive' : 'negative'}>{sinceMarked >= 0 ? '+' : ''}{sinceMarked.toFixed(1)}%</span> since</>}.
              {' '}Alerts: {alertSummary(watchItem)}
            </span>
          </div>
        )}

        <div className="stock-grid">
          {/* Chart */}
          <div className="glass-card" style={{ padding: 20, gridArea: 'chart' }}>
            <PriceChart ticker={ticker} refLines={refLines} height={340} />
          </div>

          {/* Score */}
          <div className="glass-card" style={{ padding: 20, gridArea: 'score' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 14 }}>NiftyBuddy score</h3>
            {!analysis && !analysisErr && (
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                <Mascot mood="thinking" size={36} /> Analysing momentum, trend, fundamentals and news…
              </div>
            )}
            {analysisErr && <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{analysisErr}</div>}
            {analysis && (
              <>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 14 }}>
                  <ScoreRing score={analysis.score} size={96} stroke={8} color={verdictColor(analysis.verdict)} />
                  <div>
                    <SignalBadge action={analysis.verdict} />
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>{analysis.confidence}% confidence</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{analysis.risk} risk · {analysis.horizon}</div>
                  </div>
                </div>
                {Object.entries(analysis.pillars).map(([k, p]) => (
                  <div key={k} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 30px', gap: 8, alignItems: 'center', marginBottom: 7, fontSize: '0.8rem' }}>
                    <span style={{ textTransform: 'capitalize', color: 'var(--text-secondary)' }}>{k}</span>
                    <div className="meter"><span style={{ width: `${p.score ?? 0}%`, background: scoreColor(p.score) }} /></div>
                    <span style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: p.available ? 'var(--text-primary)' : 'var(--text-muted)' }}>{p.available ? p.score : '–'}</span>
                  </div>
                ))}
                <div className="kv-grid" style={{ marginTop: 14, gridTemplateColumns: '1fr 1fr' }}>
                  <div className="kv"><div className="kv-label">Stop-loss</div><div className="kv-value" style={{ color: 'var(--accent-red)' }}>{inr(analysis.levels.stop_loss)}</div></div>
                  <div className="kv"><div className="kv-label">Target</div><div className="kv-value" style={{ color: 'var(--accent-green)' }}>{inr(analysis.levels.target)}</div></div>
                </div>
                <Link to={`/verdict/${ticker}`} className="link-btn" style={{ display: 'inline-block', marginTop: 12 }}>Why this score →</Link>
              </>
            )}
          </div>
        </div>

        {/* Key stats */}
        <div className="glass-card" style={{ padding: 20, marginTop: 20 }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 14 }}><Layers size={15} style={{ verticalAlign: '-2px', marginRight: 8 }} />Key stats</h3>
          {!profile ? <div className="skeleton" style={{ height: 120, borderRadius: 10 }} /> : (
            <div className="kv-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
              <Stat label="Market cap" value={fmtCr(f.marketCap)} />
              <Stat label="P/E" value={f.pe ?? '—'} />
              <Stat label="Price / book" value={f.bookValue && price ? (price / f.bookValue).toFixed(2) : '—'} />
              <Stat label="Book value" value={inr(f.bookValue)} />
              <Stat label="Dividend yield" value={f.dividendYield != null ? `${f.dividendYield}%` : '—'} />
              <Stat label="ROE" value={f.roe != null ? `${f.roe}%` : '—'} />
              <Stat label="ROCE" value={f.roce != null ? `${f.roce}%` : '—'} />
              <Stat label="Debt / equity" value={f.debtToEquity ?? '—'} />
              <Stat label="52-week high" value={inr(f.high52)} />
              <Stat label="52-week low" value={inr(f.low52)} />
              <Stat label="From 52w high" value={f.high52 && price ? `${((price / f.high52 - 1) * 100).toFixed(1)}%` : '—'} />
              <Stat label="Face value" value={inr(f.faceValue)} />
            </div>
          )}
          {profile && !profile.has_fundamentals && (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: 10 }}>Company fundamentals aren't available for this symbol (ETFs and index funds don't have them).</p>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginTop: 20 }}>
          {/* Growth */}
          {profile?.has_fundamentals && (
            <div className="glass-card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>Growth over time</h3>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 10 }}>Compounded yearly growth</p>
              <GrowthTable f={f} />
            </div>
          )}
          {/* Pros / cons */}
          {(f.pros?.length > 0 || f.cons?.length > 0) && (
            <div className="glass-card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Strengths & concerns</h3>
              {f.pros?.map((p) => <div key={p} style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 7 }}><span className="positive">＋</span> {p}</div>)}
              {f.cons?.map((c) => <div key={c} style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 7 }}><span className="negative">－</span> {c}</div>)}
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 8 }}>Source: screener.in (auto-generated)</div>
            </div>
          )}
        </div>

        {/* Similar */}
        <div className="glass-card" style={{ padding: 20, marginTop: 20 }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 4 }}><Building2 size={15} style={{ verticalAlign: '-2px', marginRight: 8 }} />Similar stocks</h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            Other companies in {f.industry || f.sector || 'the same industry'} — compare before you decide.
          </p>
          {!profile ? <div className="skeleton" style={{ height: 160, borderRadius: 10 }} />
            : <PeersTable peers={f.peers || []} watched={watchedSet} onWatch={(p) => setModal({ ticker: p.symbol, price: p.price })} />}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginTop: 20 }}>
          {/* News */}
          <div className="glass-card" style={{ padding: 20 }}>
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Latest news</h3>
            {!analysis ? <div className="skeleton" style={{ height: 140, borderRadius: 10 }} />
              : analysis.news.headlines?.length ? analysis.news.headlines.slice(0, 6).map((h) => (
                <a key={h.url || h.title} href={h.url} target="_blank" rel="noopener noreferrer"
                  style={{ display: 'block', padding: '9px 0', borderBottom: '1px solid var(--border-color)', color: 'var(--text-primary)', fontSize: '0.86rem' }}>
                  {h.title}
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {h.source}{h.publishedAt ? ` · ${new Date(h.publishedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : ''} <ExternalLink size={10} />
                  </div>
                </a>
              )) : <div className="empty-state" style={{ padding: '20px 0' }}>No recent news.</div>}
          </div>
          {/* About */}
          {f.about && (
            <div className="glass-card" style={{ padding: 20 }}>
              <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>About {f.name || ticker}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.7 }}>{f.about}</p>
              <a href={`https://www.screener.in/company/${ticker}/`} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.8rem', display: 'inline-block', marginTop: 10 }}>
                Full financials on screener.in <ExternalLink size={11} />
              </a>
            </div>
          )}
        </div>

        <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 20 }}>
          Prices from Yahoo Finance (may be delayed ~15 min). Fundamentals and peers from screener.in. Educational information, not investment advice.
        </p>
      </div>

      <WatchModal isOpen={!!modal} onClose={() => setModal(null)} ticker={modal?.ticker} currentPrice={modal?.price}
        item={modal?.item} onSaved={onSaved} />
    </div>
  )
}

function alertSummary(w) {
  const parts = []
  if (w.target_price) parts.push(`below ${inr(w.target_price)}`)
  if (w.alert_above) parts.push(`above ${inr(w.alert_above)}`)
  if (w.alert_pct) parts.push(`±${w.alert_pct}% move`)
  return parts.length ? parts.join(', ') : 'strong BUY setups only'
}

function Stat({ label, value }) {
  return <div className="kv"><div className="kv-label">{label}</div><div className="kv-value">{value}</div></div>
}

function GrowthTable({ f }) {
  const rows = [
    ['Sales', 'salesGrowth'], ['Profit', 'profitGrowth'], ['Share price', 'priceCagr'], ['Return on equity', 'roeHist'],
  ]
  const cols = [['10Y', '10y'], ['5Y', '5y'], ['3Y', '3y'], ['Latest', null]]
  const latestKey = (base) => (base === 'priceCagr' || base === 'roeHist' ? `${base}1y` : `${base}Ttm`)
  return (
    <table className="data-table">
      <thead><tr><th />{cols.map(([l]) => <th key={l} style={{ textAlign: 'right' }}>{l}</th>)}</tr></thead>
      <tbody>
        {rows.map(([label, base]) => (
          <tr key={base}>
            <td>{label}</td>
            {cols.map(([l, suf]) => {
              const v = f[suf ? `${base}${suf}` : latestKey(base)]
              return (
                <td key={l} style={{ textAlign: 'right' }} className={v == null || base === 'roeHist' ? '' : v >= 0 ? 'positive' : 'negative'}>
                  {v == null ? '—' : `${v}%`}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
