import { useNavigate } from 'react-router-dom'
import { Star } from 'lucide-react'

export const fmtCr = (v) => {
  if (v == null) return '—'
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)} L Cr`
  return `₹${Math.round(v).toLocaleString('en-IN')} Cr`
}
const pctCell = (v) => (v == null ? <span style={{ color: 'var(--text-muted)' }}>—</span>
  : <span className={v >= 0 ? 'positive' : 'negative'}>{v >= 0 ? '+' : ''}{v}%</span>)

/** Same-industry companies (from screener.in). Click a row to open it. */
export default function PeersTable({ peers = [], onWatch, showSimilarTo = false, watched = new Set() }) {
  const navigate = useNavigate()
  if (!peers.length) return <div className="empty-state" style={{ padding: '24px 0' }}>No comparable companies found.</div>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Company</th>
            <th style={{ textAlign: 'right' }}>Price</th>
            <th style={{ textAlign: 'right' }}>P/E</th>
            <th style={{ textAlign: 'right' }}>Market cap</th>
            <th style={{ textAlign: 'right' }}>ROCE</th>
            <th style={{ textAlign: 'right' }} title="Latest quarter net profit vs same quarter last year">Qtr profit</th>
            {onWatch && <th />}
          </tr>
        </thead>
        <tbody>
          {peers.map((p) => (
            <tr key={p.symbol} style={{ cursor: 'pointer' }} onClick={() => navigate(`/stock/${p.symbol}`)}>
              <td>
                <div style={{ fontWeight: 600 }}>{p.name} <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.75rem', fontFamily: 'var(--font-code)' }}>{p.symbol}</span></div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {showSimilarTo && p.similar_to?.length ? `Similar to ${p.similar_to.join(', ')}` : p.tagline}
                </div>
              </td>
              <td style={{ textAlign: 'right' }}>{p.price != null ? `₹${p.price.toLocaleString('en-IN')}` : '—'}</td>
              <td style={{ textAlign: 'right' }}>{p.pe ?? '—'}</td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{fmtCr(p.marketCap)}</td>
              <td style={{ textAlign: 'right' }}>{p.roce != null ? `${p.roce}%` : '—'}</td>
              <td style={{ textAlign: 'right' }}>{pctCell(p.profitGrowthQtr)}</td>
              {onWatch && (
                <td style={{ textAlign: 'right' }}>
                  <button className="btn btn-ghost btn-sm" disabled={watched.has(p.symbol)}
                    onClick={(e) => { e.stopPropagation(); onWatch(p) }} title="Add to watchlist">
                    <Star size={13} fill={watched.has(p.symbol) ? 'currentColor' : 'none'} /> {watched.has(p.symbol) ? 'Watching' : 'Watch'}
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
