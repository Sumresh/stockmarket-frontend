import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from 'recharts'
import { Crosshair, Radar, ShieldCheck, TrendingUp, TrendingDown, Clock, Info } from 'lucide-react'
import { getIntradayPlan, scanIntraday } from '../utils/api'
import { useNotifications } from '../contexts/NotificationContext'
import StockSearch from '../components/StockSearch'
import Mascot, { MascotSay, MascotLoader } from '../components/Mascot'
import { isMarketOpen } from '../components/Navbar'

const inr = (v, d = 2) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: d })}`)
const pct = (v, d = 2) => (v == null ? '—' : `${v > 0 ? '+' : ''}${Number(v).toFixed(d)}%`)
const VERDICT_MOOD = { edge: 'happy', weak: 'concerned', too_few: 'concerned', no_trades: 'idle', no_edge: 'alert' }
const VERDICT_LABEL = { edge: 'Has worked', weak: 'Weak edge', too_few: 'Too few trades', no_trades: 'No signals', no_edge: 'No edge' }
const STATUS_TEXT = {
  waiting: 'Waiting for the first 15 minutes to finish.',
  watching: 'Opening range set — watching for a breakout.',
  triggered: 'The rule has triggered today.',
  too_late: 'No breakout before 1:30 PM — no trade today.',
}

export default function IntradayPage() {
  const { showToast } = useNotifications()
  const [ticker, setTicker] = useState('')
  const [capital, setCapital] = useState(() => localStorage.getItem('nb-intraday-capital') || '100000')
  const [risk, setRisk] = useState(() => localStorage.getItem('nb-intraday-risk') || '1')
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(false)
  const [scan, setScan] = useState(null)
  const [scanning, setScanning] = useState(false)
  const open = isMarketOpen()

  useEffect(() => { localStorage.setItem('nb-intraday-capital', capital); localStorage.setItem('nb-intraday-risk', risk) }, [capital, risk])

  const loadPlan = async (t = ticker) => {
    const sym = (t || '').trim().toUpperCase()
    if (!sym) return
    setTicker(sym); setLoading(true)
    try {
      setPlan(await getIntradayPlan(sym, Number(capital) || 100000, Number(risk) || 1))
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const runScan = async () => {
    setScanning(true)
    try {
      setScan(await scanIntraday(Number(capital) || 100000, Number(risk) || 1))
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setScanning(false)
    }
  }

  return (
    <div style={{ padding: '32px 24px', minHeight: 'calc(100vh - 90px)' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <div className="section-heading">Intraday planner</div>
          <h1 style={{ fontFamily: 'var(--font-mono)', fontSize: '1.8rem', marginTop: 6 }}>Plan the day before you trade it</h1>
        </div>

        <MascotSay mood={open ? 'idle' : 'sleepy'} size={52}
          title={open ? 'Market is open — plan first, then trade only what the plan says.' : 'Market is closed — good time to plan tomorrow.'}>
          Each plan uses one tested rule: the <strong>15-minute opening-range breakout with a VWAP filter</strong>. It gives
          exact trigger, stop-loss, target and quantity for your capital, and shows how that rule did on <em>this</em> stock
          over the last ~60 trading days after costs. Most stocks show no edge most of the time, and I'll tell you when
          that's the case. Not investment advice.
        </MascotSay>

        {/* Controls */}
        <div className="glass-card" style={{ padding: 18, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ flex: '2 1 240px', minWidth: 0 }}>
            <label className="form-label">Stock</label>
            <StockSearch id="intraday-ticker" value={ticker} onChange={(v) => setTicker(v.toUpperCase())}
              onSelect={(s) => loadPlan(s.symbol)} placeholder="Search e.g. SBIN, Reliance" />
          </div>
          <div className="form-group" style={{ flex: '1 1 140px' }}>
            <label className="form-label">Capital (₹)</label>
            <input className="form-input" type="number" min="1000" step="1000" value={capital} onChange={(e) => setCapital(e.target.value)} />
          </div>
          <div className="form-group" style={{ flex: '1 1 120px' }}>
            <label className="form-label">Risk per trade</label>
            <select className="form-input" value={risk} onChange={(e) => setRisk(e.target.value)}>
              {['0.25', '0.5', '1', '1.5', '2'].map((r) => <option key={r} value={r}>{r}% of capital</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={() => loadPlan()} disabled={loading || !ticker}>
            <Crosshair size={15} /> {loading ? 'Planning…' : 'Build plan'}
          </button>
          <button className="btn btn-ghost" onClick={runScan} disabled={scanning}>
            <Radar size={15} /> {scanning ? 'Scanning…' : 'Scan my stocks'}
          </button>
        </div>

        {loading && <div className="glass-card"><MascotLoader text={`Replaying 60 days of 5-minute candles for ${ticker}…`} /></div>}
        {!loading && plan && <PlanView p={plan} />}

        {scanning && <div className="glass-card"><MascotLoader text="Testing the rule on your stocks and liquid large caps…" sub="One download, about 20 stocks, around 10–20 seconds." /></div>}
        {!scanning && scan && <ScanView scan={scan} onPick={(t) => loadPlan(t)} />}

        {!plan && !loading && !scan && !scanning && <HowItWorks />}
        <RiskRules />
      </div>
    </div>
  )
}

function PlanView({ p }) {
  const bt = p.backtest
  const live = p.mode === 'live'
  const t = p.today
  return (
    <>
      <div className="verdict-banner" data-v={bt.verdict}>
        <Mascot mood={VERDICT_MOOD[bt.verdict] || 'idle'} size={42} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
            {p.ticker}: {VERDICT_LABEL[bt.verdict]} <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.8rem' }}>· backtest of the last {bt.days} sessions</span>
          </div>
          <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{bt.verdict_text}</div>
        </div>
        <Link className="btn btn-ghost btn-sm" to={`/stock/${encodeURIComponent(p.ticker)}`}>Chart</Link>
      </div>

      <div className="intraday-grid">
        <div className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div className="section-heading">{live ? `Live · as of ${t.as_of}` : `Plan for the next session · based on ${p.prev_day.date}`}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.5rem', fontWeight: 700, marginTop: 4 }}>
                {p.ticker} <span style={{ fontSize: '1.1rem', color: 'var(--text-secondary)' }}>{inr(p.price)}</span>
              </div>
            </div>
            <span className={`badge ${p.bias === 'bullish' ? 'badge-buy' : p.bias === 'bearish' ? 'badge-sell' : 'badge-hold'}`}>
              {p.bias === 'bullish' ? <TrendingUp size={13} /> : p.bias === 'bearish' ? <TrendingDown size={13} /> : null} {p.bias}
            </span>
          </div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>{p.bias_text}{p.cpr_narrow && ' Narrow CPR today: trending days are more likely.'}</div>

          {live && (
            <div className="kv" style={{ borderBottom: 0 }}>
              <span><Clock size={12} /> {STATUS_TEXT[t.status]}</span>
              <span>Gap {pct(t.gap_pct)} · VWAP {inr(t.vwap)}</span>
            </div>
          )}
          {live && t.trade && (
            <div className="verdict-banner" data-v={t.trade.return_pct > 0 ? 'edge' : 'no_edge'}>
              <div>
                <strong>{t.trade.side}</strong> from {inr(t.trade.entry)} at {t.trade.entry_time} · stop {inr(t.trade.stop)} · target {inr(t.trade.target)}
                {t.trade.exit_reason === 'square-off'
                  ? <> · still open, now {inr(t.trade.exit)} ({pct(t.trade.return_pct)} after costs)</>
                  : <> · {t.trade.exit_reason} hit at {inr(t.trade.exit)} ({pct(t.trade.return_pct)})</>}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <SidePlan side="long" s={p.plan.long} bias={p.bias} />
            <SidePlan side="short" s={p.plan.short} bias={p.bias} />
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', gap: 6 }}>
            <Info size={13} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              {p.plan.estimated
                ? `The opening range isn't known yet, so these levels are estimated from this stock's typical first 15 minutes (${p.or_median_pct}% wide). Re-plan after 9:30 AM for exact levels.`
                : 'Levels use today\'s actual opening range (9:15–9:30).'}
              {' '}Trade only when a 5-minute candle closes beyond the trigger on the right side of VWAP. Quantity risks {inr(p.plan.risk_per_trade_rs, 0)} ({p.risk_pct}% of {inr(p.capital, 0)}) with no leverage.
            </span>
          </div>
          {p.warnings.map((w) => <div key={w} style={{ fontSize: '0.8rem', color: 'var(--accent-yellow)' }}>⚠ {w}</div>)}
        </div>

        <div className="glass-card" style={{ padding: 20 }}>
          <div className="section-heading" style={{ marginBottom: 10 }}>Key levels</div>
          <Ladder p={p} />
          <div style={{ marginTop: 14 }}>
            <div className="kv"><span>Daily ATR (14)</span><span>{inr(p.atr)} · {p.atr_pct}%</span></div>
            <div className="kv"><span>CPR width</span><span>{p.levels.cpr_width_pct}% {p.cpr_narrow ? '· narrow' : ''}</span></div>
            <div className="kv"><span>Avg turnover</span><span>₹{p.turnover_cr} Cr/day</span></div>
            <div className="kv"><span>Prev day H / L / C</span><span>{p.prev_day.high} / {p.prev_day.low} / {p.prev_day.close}</span></div>
          </div>
        </div>
      </div>

      <Backtest bt={bt} />
    </>
  )
}

function SidePlan({ side, s, bias }) {
  const favoured = (side === 'long' && bias === 'bullish') || (side === 'short' && bias === 'bearish')
  return (
    <div className="plan-side" data-side={side} style={favoured ? {} : { opacity: 0.75 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <strong style={{ color: side === 'long' ? 'var(--accent-green)' : 'var(--accent-red)' }}>
          {side === 'long' ? 'LONG (buy)' : 'SHORT (sell first)'}
        </strong>
        {favoured && <span className="status-chip" data-s="new">favoured</span>}
      </div>
      <div className="kv"><span>{side === 'long' ? 'Close above' : 'Close below'}</span><span>{inr(s.trigger)}</span></div>
      <div className="kv"><span>Stop-loss</span><span>{inr(s.stop)}</span></div>
      <div className="kv"><span>Target (2R)</span><span>{inr(s.target)}</span></div>
      <div className="kv"><span>Quantity</span><span>{s.qty}</span></div>
      <div className="kv"><span>Risk / reward</span><span>{inr(s.risk_rs, 0)} / {inr(s.reward_rs, 0)}</span></div>
    </div>
  )
}

function Ladder({ p }) {
  const L = p.levels
  const items = [
    { k: 'r', label: 'R2', v: L.r2 }, { k: 'r', label: 'R1', v: L.r1 }, { k: 'r', label: 'Prev high', v: p.prev_day.high },
    { k: 'p', label: 'CPR top', v: L.tc }, { k: 'p', label: 'Pivot', v: L.pivot }, { k: 'p', label: 'CPR bottom', v: L.bc },
    { k: 's', label: 'Prev low', v: p.prev_day.low }, { k: 's', label: 'S1', v: L.s1 }, { k: 's', label: 'S2', v: L.s2 },
    { k: 'now', label: 'Price', v: p.price },
  ]
  if (p.today?.vwap) items.push({ k: 'p', label: 'VWAP', v: p.today.vwap })
  items.sort((a, b) => b.v - a.v)
  const hi = items[0].v, lo = items[items.length - 1].v
  return (
    <div className="level-ladder">
      {items.map((it) => (
        <div key={it.label} className="level-row" data-k={it.k}>
          <span>{it.label}</span>
          <span className="bar" style={{ width: `${30 + ((it.v - lo) / (hi - lo || 1)) * 70}%` }} />
          <span style={{ textAlign: 'right' }}>{it.v?.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
        </div>
      ))}
    </div>
  )
}

function Backtest({ bt }) {
  if (!bt.trades) return null
  const up = (bt.total_return_pct || 0) >= 0
  const stats = [
    ['Trades', `${bt.trades} in ${bt.days} days`], ['Win rate', `${bt.win_rate}%`],
    ['Avg win / loss', `${pct(bt.avg_win_pct)} / ${pct(bt.avg_loss_pct)}`], ['Per trade (after costs)', pct(bt.expectancy_pct, 3)],
    ['Profit factor', bt.profit_factor ?? '—'], ['Worst drawdown', pct(bt.max_drawdown_pct)],
    ['Targets / stops hit', `${bt.targets_hit} / ${bt.stops_hit}`], ['Confidence (t-stat)', bt.t_stat],
  ]
  return (
    <div className="glass-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <div>
          <div className="section-heading">How this rule did on this stock</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
            One trade a day at most, {bt.cost_pct}% costs per trade deducted. Cumulative % return per trade, unleveraged.
          </div>
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.4rem', fontWeight: 700, color: up ? 'var(--accent-green)' : 'var(--accent-red)' }}>
          {pct(bt.total_return_pct)}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
        {stats.map(([k, v]) => (
          <div key={k} style={{ background: 'var(--bg-surface)', borderRadius: 10, padding: '10px 12px' }}>
            <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.08em' }}>{k}</div>
            <div style={{ fontFamily: 'var(--font-code)', fontWeight: 700, marginTop: 2 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ height: 200 }}>
        <ResponsiveContainer>
          <AreaChart data={bt.equity} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
            <defs>
              <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={up ? '#34d399' : '#f87171'} stopOpacity={0.35} />
                <stop offset="1" stopColor={up ? '#34d399' : '#f87171'} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: '#6f7d92', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={40}
              tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} />
            <YAxis tick={{ fill: '#6f7d92', fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} width={48} />
            <ReferenceLine y={0} stroke="rgba(148,163,184,0.35)" />
            <Tooltip contentStyle={{ background: '#121822', border: '1px solid rgba(148,163,184,.22)', borderRadius: 8 }}
              formatter={(v) => [`${v}%`, 'Cumulative']} labelStyle={{ color: '#a5b1c2' }} />
            <Area type="monotone" dataKey="cum_pct" stroke={up ? '#34d399' : '#f87171'} strokeWidth={2} fill="url(#eq)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {bt.recent?.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: 'pointer', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Last {bt.recent.length} trades</summary>
          <div style={{ overflowX: 'auto', marginTop: 8 }}>
            <table className="import-table">
              <thead><tr><th>Date</th><th>Side</th><th>Entry</th><th>Exit</th><th>Why</th><th style={{ textAlign: 'right' }}>Result</th></tr></thead>
              <tbody>
                {bt.recent.map((tr) => (
                  <tr key={tr.date}>
                    <td>{tr.date}</td><td>{tr.side}</td><td>{inr(tr.entry)} @ {tr.entry_time}</td>
                    <td>{inr(tr.exit)} @ {tr.exit_time}</td><td>{tr.exit_reason}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-code)', color: tr.return_pct > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>{pct(tr.return_pct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}

function ScanView({ scan, onPick }) {
  const rows = scan.results || []
  return (
    <div className="glass-card" style={{ overflow: 'hidden' }}>
      <div style={{ padding: '16px 18px', display: 'flex', gap: 12, alignItems: 'center' }}>
        <Mascot mood={rows.some((r) => r.backtest.verdict === 'edge') ? 'happy' : 'concerned'} size={38} />
        <div>
          <div style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>Scanned {rows.length} stocks</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Ranked by how the rule did on each stock over ~60 days. {rows.filter((r) => r.backtest.verdict === 'edge').length || 'None'} showed a reliable edge. Click one for its full plan.
          </div>
        </div>
      </div>
      <div className="scan-row head"><span>Stock</span><span>Bias</span><span className="hide-sm">Win rate</span><span className="hide-sm">Per trade</span><span>Backtest</span></div>
      {rows.map((r) => (
        <div key={r.ticker} className="scan-row" onClick={() => onPick(r.ticker)} role="button" tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && onPick(r.ticker)}>
          <span><strong style={{ fontFamily: 'var(--font-code)' }}>{r.ticker}</strong> <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>{inr(r.price)}</span></span>
          <span style={{ color: r.bias === 'bullish' ? 'var(--accent-green)' : r.bias === 'bearish' ? 'var(--accent-red)' : 'var(--text-muted)' }}>{r.bias}{r.cpr_narrow ? ' · narrow CPR' : ''}</span>
          <span className="hide-sm">{r.backtest.win_rate != null ? `${r.backtest.win_rate}%` : '—'}</span>
          <span className="hide-sm" style={{ fontFamily: 'var(--font-code)', color: (r.backtest.expectancy_pct || 0) > 0 ? 'var(--accent-green)' : 'var(--accent-red)' }}>{pct(r.backtest.expectancy_pct, 3)}</span>
          <span><span className="status-chip" data-s={r.backtest.verdict === 'edge' ? 'new' : r.backtest.verdict === 'no_edge' ? 'sell' : 'etf'}>{VERDICT_LABEL[r.backtest.verdict]}</span></span>
        </div>
      ))}
    </div>
  )
}

function HowItWorks() {
  const steps = [
    ['Before 9:15', 'Pick a stock, build the plan. Note the bias (from the CPR) and the backtest verdict. If it says "No edge", skip it.'],
    ['9:15 – 9:30', 'Do nothing. The first 15 minutes set the opening range. Re-plan after 9:30 for exact levels.'],
    ['Breakout', 'Enter only when a 5-minute candle closes beyond the range on the same side of VWAP. Use the quantity shown.'],
    ['Exit', 'Stop at the other side of the range, target at 2× risk, or square off at 3:15 PM, whichever comes first.'],
  ]
  return (
    <div className="glass-card" style={{ padding: 20 }}>
      <div className="section-heading" style={{ marginBottom: 12 }}>How to use it</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {steps.map(([h, b], i) => (
          <div key={h} style={{ background: 'var(--bg-surface)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-green)' }}>{i + 1}. {h}</div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', marginTop: 4, lineHeight: 1.55 }}>{b}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function RiskRules() {
  const rules = [
    'Never risk more than 1% of capital on one trade. The quantity already does this.',
    'Stop for the day after 2 losing trades or a 2% loss. Revenge trading is the #1 account killer.',
    'Never move a stop-loss further away, and never average down a losing intraday trade.',
    'Avoid the first 15 minutes, results days and big-news days. Gaps above 2% often reverse.',
    'Paper-trade a setup for 20+ trades before using real money, and keep a journal.',
  ]
  return (
    <div className="glass-card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <ShieldCheck size={16} color="var(--accent-green)" />
        <div className="section-heading">Risk rules that matter more than any signal</div>
      </div>
      <ul style={{ margin: '0 0 0 18px', color: 'var(--text-secondary)', fontSize: '0.86rem', lineHeight: 1.8 }}>
        {rules.map((r) => <li key={r}>{r}</li>)}
      </ul>
      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 10 }}>
        SEBI's 2024 study found 7 in 10 individual intraday traders in the cash segment lost money in FY23. Educational tool, not SEBI-registered investment advice.
      </div>
    </div>
  )
}
