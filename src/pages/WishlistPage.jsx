import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, Pencil, BellRing, Sparkles, AlertTriangle, LineChart, CheckCircle2 } from 'lucide-react'
import { getWishlist, deleteWishlistItem, getStockPrices, getWishlistSuggestions } from '../utils/api'
import { useNotifications } from '../contexts/NotificationContext'
import StockSearch from '../components/StockSearch'
import WatchModal from '../components/WatchModal'
import PeersTable from '../components/PeersTable'
import PriceChart from '../components/PriceChart'
import Mascot from '../components/Mascot'

const inr = (v) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
const ALERT_NAMES = { PRICE_BELOW: 'fall alert', PRICE_ABOVE: 'rise alert', PRICE_MOVE: 'move alert' }

export default function WishlistPage() {
  const { showToast } = useNotifications()
  const [items, setItems] = useState([])
  const [supported, setSupported] = useState(true)
  const [prices, setPrices] = useState({})
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [suggestions, setSuggestions] = useState(null)

  const load = useCallback(async () => {
    try {
      const d = await getWishlist()
      const list = d.wishlist || []
      setItems(list)
      setSupported(d.price_alerts_supported !== false)
      if (list.length) setPrices(await getStockPrices(list.map((w) => w.ticker)))
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  const loadSuggestions = useCallback(() => {
    getWishlistSuggestions().then((d) => setSuggestions(d.suggestions || [])).catch(() => setSuggestions([]))
  }, [])

  useEffect(() => { load(); loadSuggestions() }, [load, loadSuggestions])

  const remove = async (ticker) => {
    try {
      await deleteWishlistItem(ticker)
      setItems((xs) => xs.filter((w) => w.ticker !== ticker))
      showToast(`${ticker} removed`, 'success')
    } catch (e) { showToast(e.message, 'error') }
  }

  const onSaved = () => { load(); loadSuggestions() }
  const watched = useMemo(() => new Set(items.map((w) => w.ticker)), [items])

  return (
    <div className="page">
      <div className="page-container">
        <div className="page-header">
          <div>
            <div className="section-heading">Watchlist</div>
            <h1 className="page-title">Stocks you're watching</h1>
            <p className="page-subtitle">Mark a price, set alert levels, and we'll email you when they're crossed.</p>
          </div>
          <div style={{ width: 320, maxWidth: '100%' }}>
            <StockSearch id="watch-add" value={q} onChange={setQ} placeholder="Add a stock…"
              onSelect={(s) => { setQ(''); setModal({ ticker: s.symbol, price: null }) }} />
          </div>
        </div>

        {!supported && (
          <div className="callout callout-warn" style={{ marginBottom: 18 }}>
            <AlertTriangle size={16} color="var(--accent-yellow)" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Price alerts need a one-time database update: run <code>supabase/schema.sql</code> in the Supabase SQL editor. Until then only the “falls to” level is saved.</span>
          </div>
        )}

        <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 22, display: 'grid', gap: 10 }}>{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 54, borderRadius: 8 }} />)}</div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <Mascot mood="wave" size={56} />
              <div>Nothing on your watchlist yet. Search above, or open any stock and press “Watch & set alerts”.</div>
              <Link to="/stock" className="btn btn-primary btn-sm"><Plus size={14} /> Explore stocks</Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Stock</th>
                    <th style={{ textAlign: 'right' }}>Price</th>
                    <th style={{ textAlign: 'right' }}>Marked at</th>
                    <th style={{ textAlign: 'right' }}>Since marked</th>
                    <th>Alerts</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((w) => {
                    const q2 = prices[w.ticker]
                    const since = q2 && w.watch_price ? (q2.price / w.watch_price - 1) * 100 : null
                    const open = expanded === w.ticker
                    return [
                      <tr key={w.ticker}>
                        <td>
                          <Link to={`/stock/${w.ticker}`} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{w.ticker}</Link>
                          {w.notes && <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.notes}</div>}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {q2 ? <>
                            <div>{inr(q2.price)}</div>
                            <div className={q2.change_pct >= 0 ? 'positive' : 'negative'} style={{ fontSize: '0.74rem' }}>{q2.change_pct >= 0 ? '+' : ''}{q2.change_pct.toFixed(2)}% today</div>
                          </> : '—'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div>{inr(w.watch_price)}</div>
                          {w.watched_at && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{new Date(w.watched_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>}
                        </td>
                        <td style={{ textAlign: 'right' }} className={since == null ? '' : since >= 0 ? 'positive' : 'negative'}>
                          {since == null ? '—' : `${since >= 0 ? '+' : ''}${since.toFixed(1)}%`}
                        </td>
                        <td><AlertChips w={w} price={q2?.price} /></td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button className="btn btn-ghost btn-sm" title="Chart" onClick={() => setExpanded(open ? null : w.ticker)}><LineChart size={14} /></button>{' '}
                          <button className="btn btn-ghost btn-sm" title="Edit alerts" onClick={() => setModal({ ticker: w.ticker, price: q2?.price, item: w })}><Pencil size={14} /></button>{' '}
                          <button className="btn btn-ghost btn-sm" title="Remove" onClick={() => remove(w.ticker)}><Trash2 size={14} /></button>
                        </td>
                      </tr>,
                      open && (
                        <tr key={`${w.ticker}-chart`}>
                          <td colSpan={6} style={{ background: 'var(--bg-surface)', padding: 18 }}>
                            <PriceChart ticker={w.ticker} height={240} defaultRange="6M" refLines={[
                              { y: w.watch_price, label: 'Marked', color: '#a5b1c2' },
                              { y: w.target_price, label: 'Alert ↓', color: '#f87171' },
                              { y: w.alert_above, label: 'Alert ↑', color: '#34d399' },
                            ]} />
                          </td>
                        </tr>
                      ),
                    ]
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Suggestions */}
        <div className="glass-card" style={{ padding: 20, marginTop: 22 }}>
          <h3 style={{ fontSize: '1rem', marginBottom: 4 }}><Sparkles size={15} style={{ verticalAlign: '-2px', marginRight: 8, color: 'var(--accent-purple)' }} />Similar to what you watch</h3>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            Same-industry companies to the stocks on your watchlist and in your portfolio, so you can compare before buying.
          </p>
          {suggestions === null ? <div className="skeleton" style={{ height: 160, borderRadius: 10 }} />
            : suggestions.length === 0 ? <div className="empty-state" style={{ padding: '20px 0' }}>Add a few stocks to see suggestions.</div>
            : <PeersTable peers={suggestions} showSimilarTo watched={watched} onWatch={(p) => setModal({ ticker: p.symbol, price: p.price })} />}
        </div>
      </div>

      <WatchModal isOpen={!!modal} onClose={() => setModal(null)} ticker={modal?.ticker} currentPrice={modal?.price}
        item={modal?.item} onSaved={onSaved} />
    </div>
  )
}

function AlertChips({ w, price }) {
  const fired = new Set(w.price_alerts_fired || [])
  const chips = []
  const chip = (key, label, type, near) => chips.push(
    <span key={key} className="alert-chip" data-state={fired.has(type) ? 'fired' : near ? 'near' : 'armed'}
      title={fired.has(type) ? 'Sent — edit the alert to re-arm it' : near ? 'Within 3% of this level' : 'Armed'}>
      {fired.has(type) ? <CheckCircle2 size={11} /> : <BellRing size={11} />} {label}
    </span>,
  )
  const near = (lvl) => price && lvl && Math.abs(price / lvl - 1) < 0.03
  if (w.target_price) chip('b', `↓ ${inr(w.target_price)}`, 'PRICE_BELOW', near(w.target_price))
  if (w.alert_above) chip('a', `↑ ${inr(w.alert_above)}`, 'PRICE_ABOVE', near(w.alert_above))
  if (w.alert_pct) chip('p', `±${w.alert_pct}%`, 'PRICE_MOVE', false)
  if (!chips.length) return <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>BUY setups only</span>
  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label={[...fired].map((f) => ALERT_NAMES[f]).join(', ')}>{chips}</div>
  )
}
