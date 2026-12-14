export const verdictColor = (v) =>
  ({ BUY: 'var(--accent-green)', ACCUMULATE: 'var(--accent-blue)', SELL: 'var(--accent-red)' }[v] || 'var(--accent-yellow)')

export const scoreColor = (s) =>
  s == null ? 'var(--text-muted)' : s >= 62 ? 'var(--accent-green)' : s <= 40 ? 'var(--accent-red)' : 'var(--accent-yellow)'

/** Circular 0-100 gauge. */
export default function ScoreRing({ score = 0, size = 148, stroke = 11, color, label = 'Score' }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(100, score)) / 100
  const col = color || scoreColor(score)
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={col} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`} style={{ transition: 'stroke-dasharray .8s ease' }} />
      </svg>
      <div className="score-ring-label">
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: size * 0.27, fontWeight: 700, lineHeight: 1 }}>{Math.round(score)}</div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{label} / 100</div>
      </div>
    </div>
  )
}
