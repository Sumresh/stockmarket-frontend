import { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer, ComposedChart, Area, Line, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid,
} from 'recharts'
import { getStockHistory } from '../utils/api'

const RANGES = ['1D', '5D', '1M', '6M', '1Y', '3Y', '5Y', 'MAX']
const GREEN = '#34d399'
const RED = '#f87171'

const fmtPrice = (v) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)

function fmtTick(t, range) {
  const d = new Date(t)
  if (range === '1D') return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  if (range === '5D') return d.toLocaleDateString('en-IN', { weekday: 'short' })
  if (range === '1M' || range === '6M') return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  if (range === '1Y') return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
  return d.getFullYear().toString()
}

function fmtFull(t, range) {
  const d = new Date(t)
  return range === '1D' || range === '5D'
    ? d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

/**
 * Price chart with range tabs.
 * refLines: [{ y, label, color }] — e.g. your marked price, alert levels, stop-loss.
 */
export default function PriceChart({ ticker, refLines = [], height = 320, defaultRange = '1Y', compact = false }) {
  const [range, setRange] = useState(defaultRange)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState({ sma50: true, sma200: true, nifty: false })

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    getStockHistory(ticker, range)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [ticker, range])

  const up = (data?.change_pct ?? 0) >= 0
  const color = up ? GREEN : RED
  const hasSma = data?.points?.some((p) => p.sma50 != null)
  const hasNifty = data?.points?.some((p) => p.nifty != null)

  const [yMin, yMax, vMax] = useMemo(() => {
    if (!data?.points?.length) return [0, 1, 1]
    const vals = []
    data.points.forEach((p) => {
      vals.push(p.c)
      if (show.sma50 && p.sma50) vals.push(p.sma50)
      if (show.sma200 && p.sma200) vals.push(p.sma200)
      if (show.nifty && p.nifty) vals.push(p.nifty)
    })
    refLines.forEach((r) => r.y && vals.push(r.y))
    const lo = Math.min(...vals), hi = Math.max(...vals)
    const pad = (hi - lo) * 0.08 || hi * 0.02
    return [lo - pad, hi + pad, Math.max(...data.points.map((p) => p.v || 0)) || 1]
  }, [data, show, refLines])

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'baseline', flexWrap: 'wrap', minHeight: 24 }}>
          {data && !loading && (
            <>
              <span style={{ color, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                {up ? '+' : ''}{data.change_pct}% <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.8rem' }}>{range === '1D' ? 'today' : `in ${range}`}</span>
              </span>
              {data.nifty_change_pct != null && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  NIFTY 50: <span style={{ color: data.nifty_change_pct >= 0 ? GREEN : RED }}>{data.nifty_change_pct >= 0 ? '+' : ''}{data.nifty_change_pct}%</span>
                </span>
              )}
            </>
          )}
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {RANGES.map((r) => (
            <button key={r} className={`tab ${range === r ? 'active' : ''}`} onClick={() => setRange(r)} style={{ padding: '5px 10px', fontSize: '0.78rem' }}>{r}</button>
          ))}
        </div>
      </div>

      <div style={{ height, position: 'relative' }}>
        {loading && <div className="skeleton" style={{ position: 'absolute', inset: 0, borderRadius: 10 }} />}
        {error && !loading && <div className="empty-state" style={{ height: '100%' }}>{error}</div>}
        {data && !loading && !error && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.points} margin={{ top: 6, right: 4, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={`fill-${ticker}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148,163,184,0.08)" vertical={false} />
              <XAxis dataKey="t" tickFormatter={(t) => fmtTick(t, range)} minTickGap={42}
                tick={{ fill: '#6f7d92', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="p" domain={[yMin, yMax]} orientation="right" width={compact ? 0 : 62} hide={compact}
                tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0))}
                tick={{ fill: '#6f7d92', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="v" domain={[0, vMax * 5]} hide />
              <Tooltip content={<ChartTooltip range={range} />} cursor={{ stroke: 'rgba(148,163,184,0.35)', strokeDasharray: '3 3' }} />
              {!compact && <Bar yAxisId="v" dataKey="v" fill="rgba(148,163,184,0.18)" isAnimationActive={false} />}
              <Area yAxisId="p" type="monotone" dataKey="c" stroke={color} strokeWidth={2} fill={`url(#fill-${ticker})`}
                isAnimationActive={false} dot={false} activeDot={{ r: 4, fill: color, stroke: '#0a0e15' }} />
              {hasSma && show.sma50 && <Line yAxisId="p" dataKey="sma50" stroke="#60a5fa" strokeWidth={1.4} dot={false} isAnimationActive={false} connectNulls />}
              {hasSma && show.sma200 && <Line yAxisId="p" dataKey="sma200" stroke="#fbbf24" strokeWidth={1.4} dot={false} isAnimationActive={false} connectNulls />}
              {hasNifty && show.nifty && <Line yAxisId="p" dataKey="nifty" stroke="#a78bfa" strokeWidth={1.4} strokeDasharray="4 3" dot={false} isAnimationActive={false} />}
              {refLines.filter((r) => r.y).map((r) => (
                <ReferenceLine key={r.label} yAxisId="p" y={r.y} stroke={r.color || '#a5b1c2'} strokeDasharray="5 4"
                  label={{ value: `${r.label} ${fmtPrice(r.y)}`, position: 'insideTopLeft', fill: r.color || '#a5b1c2', fontSize: 11 }} />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {!compact && (hasSma || hasNifty) && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          {hasSma && <Toggle on={show.sma50} color="#60a5fa" label="50-day avg" onClick={() => setShow({ ...show, sma50: !show.sma50 })} />}
          {hasSma && <Toggle on={show.sma200} color="#fbbf24" label="200-day avg" onClick={() => setShow({ ...show, sma200: !show.sma200 })} />}
          {hasNifty && <Toggle on={show.nifty} color="#a78bfa" label="vs NIFTY 50" onClick={() => setShow({ ...show, nifty: !show.nifty })} />}
        </div>
      )}
    </div>
  )
}

function Toggle({ on, color, label, onClick }) {
  return (
    <button onClick={onClick} style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 99, cursor: 'pointer',
      font: 'inherit', fontSize: '0.75rem', border: '1px solid var(--border-color)',
      background: on ? 'rgba(148,163,184,0.1)' : 'transparent', color: on ? 'var(--text-primary)' : 'var(--text-muted)',
    }}>
      <span style={{ width: 10, height: 2, background: on ? color : 'var(--text-muted)', borderRadius: 2 }} /> {label}
    </button>
  )
}

function ChartTooltip({ active, payload, range }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const row = (label, v, color) => v != null && (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
      <span style={{ color: color || 'var(--text-muted)' }}>{label}</span><span>{fmtPrice(v)}</span>
    </div>
  )
  return (
    <div style={{ background: '#131923', border: '1px solid rgba(148,163,184,0.2)', borderRadius: 10, padding: '10px 12px', fontSize: '0.78rem', minWidth: 170, boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>
      <div style={{ color: 'var(--text-muted)', marginBottom: 6 }}>{fmtFull(p.t, range)}</div>
      <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 4, fontFamily: 'var(--font-mono)' }}>{fmtPrice(p.c)}</div>
      {row('50-day avg', p.sma50, '#60a5fa')}
      {row('200-day avg', p.sma200, '#fbbf24')}
      {row('NIFTY (rebased)', p.nifty, '#a78bfa')}
      {p.v != null && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, color: 'var(--text-muted)' }}><span>Volume</span><span>{Number(p.v).toLocaleString('en-IN')}</span></div>}
    </div>
  )
}
