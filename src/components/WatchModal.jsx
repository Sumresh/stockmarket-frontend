import { useEffect, useState } from 'react'
import { BellRing, Info } from 'lucide-react'
import Modal from './Modal'
import { addWishlistItem } from '../utils/api'
import { useNotifications } from '../contexts/NotificationContext'

const num = (v) => (v === '' || v == null ? null : Number(v))
const round = (v) => Math.round(v * 100) / 100

/**
 * Add a stock to the watchlist (or edit it) with the price the user is
 * marking it at and up to three price alerts.
 */
export default function WatchModal({ isOpen, onClose, ticker, currentPrice, item, onSaved }) {
  const { showToast } = useNotifications()
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setForm({
      watch_price: item?.watch_price ?? currentPrice ?? '',
      target_price: item?.target_price ?? '',
      alert_above: item?.alert_above ?? '',
      alert_pct: item?.alert_pct ?? '',
      notes: item?.notes ?? '',
    })
  }, [isOpen, item, currentPrice])

  const base = num(form.watch_price)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const preset = (k, pct) => base && setForm({ ...form, [k]: round(base * (1 + pct / 100)) })

  const save = async () => {
    const payload = {
      ticker,
      watch_price: num(form.watch_price),
      target_price: num(form.target_price),
      alert_above: num(form.alert_above),
      alert_pct: num(form.alert_pct),
      notes: form.notes?.trim() || null,
    }
    if (payload.target_price && payload.alert_above && payload.target_price >= payload.alert_above) {
      showToast('The “falls to” level should be below the “rises to” level.', 'error')
      return
    }
    setSaving(true)
    try {
      const res = await addWishlistItem(payload)
      showToast(item ? `${ticker} alerts updated` : `${ticker} added to your watchlist`, 'success')
      onSaved?.(res.item)
      onClose()
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const pctFrom = (v) => (base && num(v) ? ((num(v) / base - 1) * 100).toFixed(1) : null)

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={item ? `Edit ${ticker} alerts` : `Watch ${ticker}`}
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={saving}><BellRing size={15} /> {saving ? 'Saving…' : 'Save & arm alerts'}</button>
      </>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="form-group">
          <label className="form-label">Marked price</label>
          <input className="form-input" type="number" step="0.05" min="0" value={form.watch_price ?? ''} onChange={set('watch_price')} placeholder="Price when you looked at it" />
          <span className="form-hint">
            The price you're tracking from{currentPrice ? ` — current price is ₹${currentPrice.toLocaleString('en-IN')}` : ''}.
            {currentPrice && num(form.watch_price) !== currentPrice && (
              <button type="button" className="link-btn" style={{ marginLeft: 6 }} onClick={() => setForm({ ...form, watch_price: currentPrice })}>Use current</button>
            )}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div className="form-group">
            <label className="form-label">Alert if it falls to</label>
            <input className="form-input" type="number" step="0.05" min="0" value={form.target_price ?? ''} onChange={set('target_price')} placeholder="e.g. buy-the-dip level" />
            <Presets onPick={(p) => preset('target_price', p)} values={[-5, -10, -20]} disabled={!base} />
            {pctFrom(form.target_price) && <span className="form-hint">{pctFrom(form.target_price)}% from marked</span>}
          </div>
          <div className="form-group">
            <label className="form-label">Alert if it rises to</label>
            <input className="form-input" type="number" step="0.05" min="0" value={form.alert_above ?? ''} onChange={set('alert_above')} placeholder="e.g. breakout level" />
            <Presets onPick={(p) => preset('alert_above', p)} values={[5, 10, 20]} disabled={!base} />
            {pctFrom(form.alert_above) && <span className="form-hint">+{pctFrom(form.alert_above)}% from marked</span>}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">…or alert on any move of</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input className="form-input" type="number" step="0.5" min="0" max="100" value={form.alert_pct ?? ''} onChange={set('alert_pct')} placeholder="e.g. 8" style={{ maxWidth: 120 }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>% up or down from the marked price</span>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Notes</label>
          <input className="form-input" value={form.notes ?? ''} onChange={set('notes')} placeholder="Why are you watching it?" maxLength={500} />
        </div>

        <div className="callout callout-info">
          <Info size={15} color="var(--accent-blue)" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>Checked every 15 minutes in market hours. Each alert emails you once; saving again re-arms it. You'll also hear about strong BUY setups on watched stocks.</span>
        </div>
      </div>
    </Modal>
  )
}

function Presets({ values, onPick, disabled }) {
  return (
    <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
      {values.map((v) => (
        <button key={v} type="button" disabled={disabled} onClick={() => onPick(v)} style={{
          padding: '2px 8px', fontSize: '0.72rem', borderRadius: 6, cursor: disabled ? 'default' : 'pointer', font: 'inherit',
          border: '1px solid var(--border-color)', background: 'var(--bg-surface)', color: 'var(--text-secondary)',
        }}>{v > 0 ? '+' : ''}{v}%</button>
      ))}
    </div>
  )
}
