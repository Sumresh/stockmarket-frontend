import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Trash2, RefreshCw, Play, X, Check, Upload, Edit, CheckSquare, Square, Minus, Pencil, Save } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { getPortfolio, addHolding, deleteHolding, runMyCheck, getStockPrices, getYahooPrice } from '../utils/api'
import Modal from '../components/Modal'
import SignalBadge from '../components/SignalBadge'
import StockSearch from '../components/StockSearch'
import ImportWizard from '../components/ImportWizard'
import Mascot, { MascotSay } from '../components/Mascot'

export default function PortfolioPage() {
  const { user } = useAuth()
  const { showToast, addNotification, addEmailAlert } = useNotifications()

  const [holdings, setHoldings] = useState([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [runResult, setRunResult] = useState(null)

  // Add holding form
  const [ticker, setTicker] = useState('')
  const [qty, setQty] = useState('')
  const [avgPrice, setAvgPrice] = useState('')
  const [saving, setSaving] = useState(false)

  // Import wizard
  const [showImport, setShowImport] = useState(false)

  // Multi-select & bulk edit
  const [selected, setSelected] = useState(new Set())
  const [showBulkEdit, setShowBulkEdit] = useState(false)
  const [bulkEdits, setBulkEdits] = useState({}) // { ticker: { quantity, avg_buy_price } }
  const [bulkSaving, setBulkSaving] = useState(false)

  // Single-row inline edit
  const [editingRow, setEditingRow] = useState(null) // ticker being edited inline
  const [editValues, setEditValues] = useState({ quantity: '', avg_buy_price: '' })

  // Live market prices: { TICKER: { price, prev_close, change_pct } }
  const [prices, setPrices] = useState({})
  const [loadingPrices, setLoadingPrices] = useState(false)

  useEffect(() => { fetchHoldings() }, [])

  // Read from backend API (sends X-User-Id automatically)
  const fetchHoldings = async () => {
    setLoading(true)
    try {
      const res = await getPortfolio()
      const loaded = res.holdings || []
      setHoldings(loaded)
      // Fetch prices after holdings load
      if (loaded.length > 0) {
        fetchPrices(loaded.map((h) => h.ticker))
      }
    } catch {
      showToast('Cannot load portfolio. Check backend connection.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const fetchPrices = async (tickers) => {
    if (!tickers || tickers.length === 0) return
    setLoadingPrices(true)
    try {
      // Try backend /prices endpoint first (fastest)
      const data = await getStockPrices(tickers)
      if (data && Object.keys(data).length > 0) {
        setPrices(data)
        setLoadingPrices(false)
        return
      }
    } catch { /* fall through to Yahoo */ }

    // Fallback: Yahoo Finance per-ticker (CORS-friendly)
    const result = {}
    await Promise.allSettled(
      tickers.map(async (t) => {
        const d = await getYahooPrice(t)
        if (d) result[t] = d
      })
    )
    setPrices(result)
    setLoadingPrices(false)
  }

  const handleAddHolding = async (e) => {
    e.preventDefault()
    if (!ticker || !qty || !avgPrice) return
    setSaving(true)
    try {
      await addHolding(ticker.toUpperCase(), parseFloat(qty), parseFloat(avgPrice))
      showToast(`${ticker.toUpperCase()} saved to portfolio.`, 'success')
      setShowModal(false)
      setTicker(''); setQty(''); setAvgPrice('')
      await fetchHoldings()
    } catch {
      showToast('Failed to add holding.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (t) => {
    if (!window.confirm(`Remove ${t} from portfolio?`)) return
    try {
      await deleteHolding(t)
      showToast(`${t} removed.`, 'success')
      setSelected((prev) => { const next = new Set(prev); next.delete(t); return next })
      await fetchHoldings()
    } catch {
      showToast('Failed to remove holding.', 'error')
    }
  }

  // ── Single-row inline edit ──────────────────────────────────
  const startInlineEdit = (h) => {
    setEditingRow(h.ticker)
    setEditValues({ quantity: String(h.quantity), avg_buy_price: String(h.avg_buy_price) })
  }

  const cancelInlineEdit = () => {
    setEditingRow(null)
    setEditValues({ quantity: '', avg_buy_price: '' })
  }

  const saveInlineEdit = async () => {
    const q = parseFloat(editValues.quantity)
    const p = parseFloat(editValues.avg_buy_price)
    if (!q || !p || q <= 0 || p <= 0) {
      showToast('Enter valid quantity and price.', 'error')
      return
    }
    try {
      await addHolding(editingRow, q, p)
      showToast(`${editingRow} updated.`, 'success')
      setEditingRow(null)
      setEditValues({ quantity: '', avg_buy_price: '' })
      await fetchHoldings()
    } catch {
      showToast('Failed to update holding.', 'error')
    }
  }

  // ── Multi-select helpers ─────────────────────────────────────
  const allSelected = holdings.length > 0 && selected.size === holdings.length
  const someSelected = selected.size > 0 && selected.size < holdings.length

  const toggleSelect = (ticker) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(ticker)) next.delete(ticker)
      else next.add(ticker)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(holdings.map((h) => h.ticker)))
    }
  }

  const clearSelection = () => setSelected(new Set())

  // ── Bulk edit ────────────────────────────────────────────────
  const openBulkEdit = () => {
    const edits = {}
    holdings
      .filter((h) => selected.has(h.ticker))
      .forEach((h) => {
        edits[h.ticker] = { quantity: String(h.quantity), avg_buy_price: String(h.avg_buy_price) }
      })
    setBulkEdits(edits)
    setShowBulkEdit(true)
  }

  const updateBulkEdit = (ticker, field, value) => {
    setBulkEdits((prev) => ({
      ...prev,
      [ticker]: { ...prev[ticker], [field]: value },
    }))
  }

  const handleBulkSave = async () => {
    setBulkSaving(true)
    let successCount = 0
    let failCount = 0
    for (const [tick, vals] of Object.entries(bulkEdits)) {
      const q = parseFloat(vals.quantity)
      const p = parseFloat(vals.avg_buy_price)
      if (!q || !p || q <= 0 || p <= 0) {
        failCount++
        continue
      }
      try {
        await addHolding(tick, q, p)
        successCount++
      } catch {
        failCount++
      }
    }
    if (successCount > 0) showToast(`${successCount} holding(s) updated.`, 'success')
    if (failCount > 0) showToast(`${failCount} holding(s) failed to update.`, 'error')
    setShowBulkEdit(false)
    setSelected(new Set())
    setBulkSaving(false)
    await fetchHoldings()
  }

  // ── Bulk delete ──────────────────────────────────────────────
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const handleBulkDelete = async () => {
    const tickers = [...selected]
    if (tickers.length === 0) {
      return
    }
    const confirmed = window.confirm(`Remove ${tickers.length} holding(s) from portfolio?\n\n${tickers.join(', ')}`)
    if (!confirmed) return

    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        tickers.map((t) => {
          return deleteHolding(t)
        })
      )
      const successCount = results.filter((r) => r.status === 'fulfilled').length
      const failCount = results.filter((r) => r.status === 'rejected').length

      if (successCount > 0) showToast(`${successCount} holding(s) removed.`, 'success')
      if (failCount > 0) {
        const failedTickers = tickers.filter((_, i) => results[i].status === 'rejected')
        showToast(`Failed to remove: ${failedTickers.join(', ')}`, 'error')
      }
    } catch {
      showToast('Bulk delete failed.', 'error')
    } finally {
      setSelected(new Set())
      setBulkDeleting(false)
      await fetchHoldings()
    }
  }

  const handleRunCheck = async () => {
    setRunning(true)
    setRunResult(null)
    try {
      const res = await runMyCheck()
      setRunResult(res)
      const alerts = res.checked.filter((r) => r.alert_type && !r.suppressed)
      res.checked.forEach((r) => r.verdict && addNotification({
        type: r.action || r.verdict, ticker: r.ticker, source: 'run-check',
        message: `${r.verdict} · score ${Math.round(r.score)}${r.alert_type ? ` · ${r.alert_type.replace(/_/g, ' ').toLowerCase()}` : ''}`,
      }))
      if (res.alerts_sent > 0) {
        alerts.forEach((r) => addEmailAlert({ type: r.action, ticker: r.ticker, channel: 'email', message: `${r.alert_type} alert sent` }))
        showToast(`Check complete — ${res.alerts_sent} alert${res.alerts_sent > 1 ? 's' : ''} sent to you.`, 'success')
      } else if (res.delivery_error) {
        showToast(`Alerts found but not delivered: ${res.delivery_error}`, 'error', 9000)
      } else {
        showToast(alerts.length ? 'Check complete.' : 'Check complete — nothing needs your attention right now.', 'success')
      }
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setRunning(false)
    }
  }

  const nonStocks = holdings.filter((h) => h.kind && h.kind !== 'equity')
  const removeNonStocks = async () => {
    const list = nonStocks.map((h) => h.ticker)
    if (!window.confirm(`Remove ${list.length} non-stock holding(s)?\n\n${list.join(', ')}`)) return
    await Promise.allSettled(list.map((t) => deleteHolding(t)))
    showToast(`Removed ${list.join(', ')}.`, 'success')
    await fetchHoldings()
  }

  const displayResults = runResult?.checked || []

  return (
    <div style={styles.page} className="portfolio-page">
      <div style={styles.container}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <div className="section-heading">Portfolio Manager</div>
            <h1 style={{ fontFamily: 'var(--font-mono)', fontSize: '1.8rem', marginTop: '6px' }}>
              Your Holdings
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
              Your NSE positions with live P&L. Checked every 15 minutes during market hours.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={fetchHoldings}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="btn btn-ghost btn-sm" onClick={handleRunCheck} disabled={running}>
              <Play size={14} /> {running ? 'Checking…' : 'Check now'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowImport(true)}>
              <Upload size={14} /> Import holdings
            </button>
            <button id="add-holding-btn" className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
              <Plus size={14} /> Add Holding
            </button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selected.size > 0 && (
          <div style={styles.bulkBar}>
            <div style={styles.bulkBarLeft}>
              <CheckSquare size={16} color="var(--accent-green)" />
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: '700' }}>
                {selected.size} selected
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button className="btn btn-ghost btn-sm" onClick={openBulkEdit}>
                <Edit size={14} /> Edit Selected
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleBulkDelete} disabled={bulkDeleting}>
                <Trash2 size={14} /> {bulkDeleting ? 'Deleting...' : 'Delete Selected'}
              </button>
              <button
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px 8px', fontSize: '0.78rem' }}
                onClick={clearSelection}
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* ETFs / unrecognised symbols left over from older imports */}
        {nonStocks.length > 0 && (
          <MascotSay mood="concerned" size={44} compact style={{ marginBottom: 18 }}
            title={`${nonStocks.length} holding${nonStocks.length > 1 ? 's are' : ' is'} not a company stock`}
            actions={<button className="btn btn-ghost btn-sm" onClick={removeNonStocks}><Trash2 size={13} /> Remove {nonStocks.map((h) => h.ticker).join(', ')}</button>}>
            {nonStocks.map((h) => `${h.ticker} (${h.kind === 'etf' ? 'ETF' : h.kind === 'unknown' ? 'not found on NSE' : h.kind})`).join(', ')}.
            I can track their price, but there are no company fundamentals to analyse, so their signals are less reliable.
          </MascotSay>
        )}

        {running && (
          <MascotSay mood="thinking" size={44} compact style={{ marginBottom: 18 }} title="Checking your stocks…">
            Scoring momentum, trend, fundamentals and news for each holding. This takes up to a minute.
          </MascotSay>
        )}

        {/* Run Result */}
        {runResult && (
          <div style={styles.runResultCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Mascot mood={runResult.delivery_error ? 'concerned' : runResult.alerts_sent ? 'alert' : 'happy'} size={38} />
                <div>
                <h3 style={{ fontSize: '1rem' }}>Check results</h3>
                <div style={{ fontSize: '0.78rem', color: runResult.delivery_error ? 'var(--accent-red)' : 'var(--text-muted)', marginTop: 2 }}>
                  {runResult.delivery_error ? `Alerts not delivered — ${runResult.delivery_error}`
                    : runResult.alerts_sent ? `${runResult.alerts_sent} alert(s) emailed to you`
                    : 'No new alerts to send'}
                </div>
                </div>
              </div>
              <button style={styles.closeBtn} onClick={() => setRunResult(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {displayResults.map((r) => (
                <div key={`${r.source}-${r.ticker}`} style={styles.runResultRow}>
                  <Link to={`/verdict/${r.ticker}`} style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--text-primary)', minWidth: 110 }}>
                    {r.ticker}{r.source === 'wishlist' && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginLeft: 6 }}>watchlist</span>}
                  </Link>
                  {r.error ? <span style={{ color: 'var(--accent-red)', fontSize: '0.8rem' }}>{r.error}</span> : (
                    <span style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>score {Math.round(r.score)}</span>
                      {r.alert_type && (
                        <span style={{ fontSize: '0.75rem', color: r.suppressed ? 'var(--text-muted)' : 'var(--accent-yellow)' }}>
                          {r.alert_type.replace(/_/g, ' ').toLowerCase()}{r.suppressed ? ' (already sent today)' : r.notified ? ' · emailed' : ''}
                        </span>
                      )}
                      <SignalBadge action={r.action || r.verdict} />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Holdings Table */}
        <div className="glass-card" style={{ overflow: 'hidden' }}>
          {/* Summary bar — only shown when we have prices */}
          {!loading && holdings.length > 0 && (
            <PortfolioSummary holdings={holdings} prices={prices} loadingPrices={loadingPrices} onRefreshPrices={() => fetchPrices(holdings.map((h) => h.ticker))} />
          )}

          {loading ? (
            <div style={{ padding: '40px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: '52px', borderRadius: '8px' }} />)}
            </div>
          ) : holdings.length === 0 ? (
            <div style={{ padding: '56px 24px', display: 'flex', justifyContent: 'center' }}>
              <MascotSay mood="wave" size={72} align="center" title="Hi, I'm Buddy! Let's set up your portfolio"
                actions={<>
                  <button className="btn btn-primary" onClick={() => setShowImport(true)}><Upload size={16} /> Import a holdings file</button>
                  <button className="btn btn-ghost" onClick={() => setShowModal(true)}><Plus size={16} /> Add a stock</button>
                </>}>
                Upload the holdings file from any broker (CSV, Excel or PDF) or add stocks one by one.
                I'll watch them every 15 minutes during market hours and email you when something needs attention.
              </MascotSay>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }} className="data-table-wrap">
              <table className="data-table portfolio-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <button
                        onClick={toggleSelectAll}
                        style={styles.checkboxBtn}
                        title={allSelected ? 'Deselect all' : 'Select all'}
                      >
                        {allSelected ? (
                          <CheckSquare size={16} color="var(--accent-green)" />
                        ) : someSelected ? (
                          <Minus size={16} color="var(--accent-green)" style={{ background: 'var(--accent-green-dim)', borderRadius: '3px' }} />
                        ) : (
                          <Square size={16} color="var(--text-muted)" />
                        )}
                      </button>
                    </th>
                    <th>Ticker</th>
                    <th>Qty</th>
                    <th>Avg Buy</th>
                    <th>Investment</th>
                    <th>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        CMP
                        {loadingPrices && (
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-green)', display: 'inline-block', animation: 'pulse-ring 1.5s ease-out infinite' }} />
                        )}
                      </span>
                    </th>
                    <th>Change</th>
                    <th>P&amp;L</th>
                    <th>Cur. Value</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h) => {
                    const isEditing = editingRow === h.ticker
                    const displayQty = isEditing ? editValues.quantity : h.quantity
                    const displayPrice = isEditing ? editValues.avg_buy_price : h.avg_buy_price
                    const investment = parseFloat(displayQty || 0) * parseFloat(displayPrice || 0)
                    const isSelected = selected.has(h.ticker)

                    // Live price data
                    const priceData = prices[h.ticker]
                    const cmp = priceData?.price
                    const changePct = priceData?.change_pct
                    const currentValue = cmp ? cmp * parseFloat(h.quantity || 0) : null
                    const pnl = currentValue !== null ? currentValue - investment : null
                    const pnlPct = investment > 0 && pnl !== null ? (pnl / investment) * 100 : null

                    return (
                      <tr
                        key={h.ticker}
                        style={{
                          ...(isSelected ? { background: 'rgba(52,211,153,0.04)' } : {}),
                          ...(isEditing ? { background: 'rgba(52,211,153,0.06)', borderLeft: '3px solid var(--accent-green)' } : {}),
                        }}
                      >
                        <td style={{ textAlign: 'center' }}>
                          <button
                            onClick={() => toggleSelect(h.ticker)}
                            style={styles.checkboxBtn}
                          >
                            {isSelected ? (
                              <CheckSquare size={16} color="var(--accent-green)" />
                            ) : (
                              <Square size={16} color="var(--text-muted)" />
                            )}
                          </button>
                        </td>
                        <td>
                          <Link to={`/stock/${encodeURIComponent(h.ticker)}`} style={{ fontFamily: 'var(--font-mono)', fontWeight: '700', fontSize: '1rem', color: 'var(--accent-green)' }}>
                            {h.ticker}
                          </Link>
                          {h.kind && h.kind !== 'equity' && (
                            <span className="status-chip" data-s="etf" style={{ marginLeft: 8 }}>{h.kind === 'unknown' ? 'unlisted?' : h.kind}</span>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="number"
                              className="form-input"
                              style={styles.inlineInput}
                              value={editValues.quantity}
                              onChange={(e) => setEditValues((v) => ({ ...v, quantity: e.target.value }))}
                              min="0.001"
                              step="any"
                              autoFocus
                            />
                          ) : (
                            <span style={{ color: 'var(--text-secondary)' }}>{h.quantity}</span>
                          )}
                        </td>
                        <td>
                          {isEditing ? (
                            <input
                              type="number"
                              className="form-input"
                              style={styles.inlineInput}
                              value={editValues.avg_buy_price}
                              onChange={(e) => setEditValues((v) => ({ ...v, avg_buy_price: e.target.value }))}
                              min="0.01"
                              step="any"
                            />
                          ) : (
                            <span style={{ fontFamily: 'var(--font-mono)' }}>₹{h.avg_buy_price}</span>
                          )}
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                          ₹{investment.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </td>

                        {/* CMP */}
                        <td style={{ fontFamily: 'var(--font-mono)', fontWeight: '700' }}>
                          {loadingPrices && !cmp ? (
                            <div className="skeleton" style={{ height: '16px', width: '60px', borderRadius: '4px' }} />
                          ) : cmp ? (
                            <span style={{ color: 'var(--text-primary)' }}>₹{cmp.toLocaleString('en-IN')}</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                          )}
                        </td>

                        {/* Daily Change % */}
                        <td>
                          {loadingPrices && changePct === undefined ? (
                            <div className="skeleton" style={{ height: '16px', width: '50px', borderRadius: '4px' }} />
                          ) : changePct !== undefined && changePct !== null ? (
                            <span style={{
                              fontFamily: 'var(--font-mono)', fontWeight: '700', fontSize: '0.82rem',
                              color: changePct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                            }}>
                              {changePct >= 0 ? '▲' : '▼'} {Math.abs(changePct).toFixed(2)}%
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                          )}
                        </td>

                        {/* Unrealized P&L */}
                        <td>
                          {loadingPrices && pnl === null ? (
                            <div className="skeleton" style={{ height: '16px', width: '70px', borderRadius: '4px' }} />
                          ) : pnl !== null ? (
                            <div>
                              <div style={{
                                fontFamily: 'var(--font-mono)', fontWeight: '700', fontSize: '0.85rem',
                                color: pnl >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                              }}>
                                {pnl >= 0 ? '+' : ''}₹{Math.abs(pnl).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                              </div>
                              {pnlPct !== null && (
                                <div style={{
                                  fontSize: '0.7rem', fontFamily: 'var(--font-mono)',
                                  color: pnlPct >= 0 ? 'var(--accent-green)' : 'var(--accent-red)',
                                  opacity: 0.8,
                                }}>
                                  {pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                          )}
                        </td>

                        {/* Current Value */}
                        <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', fontWeight: '600' }}>
                          {loadingPrices && currentValue === null ? (
                            <div className="skeleton" style={{ height: '16px', width: '65px', borderRadius: '4px' }} />
                          ) : currentValue !== null ? (
                            `₹${currentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                          )}
                        </td>

                        <td>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            {isEditing ? (
                              <>
                                <button
                                  className="btn btn-primary btn-sm"
                                  onClick={saveInlineEdit}
                                  title="Save changes"
                                >
                                  <Save size={13} /> Save
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={cancelInlineEdit}
                                  title="Cancel"
                                >
                                  <X size={13} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => startInlineEdit(h)}
                                  title="Edit holding"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => window.location.assign(`/verdict/${h.ticker}`)}
                                  title="Analyze"
                                >
                                  Analyze
                                </button>
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDelete(h.ticker)}
                                  title="Remove"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Contact info reminder */}
        <div style={styles.infoBox}>
          <div style={{ fontSize: '1.2rem' }}>📬</div>
          <div>
            <strong style={{ fontSize: '0.9rem' }}>Alert Delivery</strong>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '2px' }}>
              During market hours we check these holdings every 15 minutes and email{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{user?.email}</strong> when one needs attention.
              <Link to="/settings" style={{ color: 'var(--accent-green)', marginLeft: '6px' }}>Alert settings & test email →</Link>
            </p>
          </div>
        </div>
      </div>

      <ImportWizard isOpen={showImport} onClose={() => setShowImport(false)} onDone={() => fetchHoldings()} />

      {/* Add Holding Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Add Stock Holding"
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
            <button
              id="save-holding-btn"
              className="btn btn-primary"
              onClick={handleAddHolding}
              disabled={saving}
            >
              {saving ? 'Saving...' : <><Check size={14} /> Save Holding</>}
            </button>
          </>
        }
      >
        <form onSubmit={handleAddHolding} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className="form-group">
            <label className="form-label">NSE Ticker Symbol *</label>
            <StockSearch
              id="holding-ticker"
              value={ticker}
              onChange={(val) => setTicker(val.toUpperCase())}
              onSelect={(s) => setTicker(s.symbol)}
              placeholder="Search stocks... e.g. TCS, Reliance"
            />
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Search by ticker or company name
            </span>
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Quantity *</label>
              <input
                id="holding-qty"
                type="number"
                className="form-input"
                placeholder="e.g. 10"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                min="0.001"
                step="any"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Avg Buy Price (₹) *</label>
              <input
                id="holding-price"
                type="number"
                className="form-input"
                placeholder="e.g. 3450"
                value={avgPrice}
                onChange={(e) => setAvgPrice(e.target.value)}
                min="0.01"
                step="any"
                required
              />
            </div>
          </div>

          {ticker && qty && avgPrice && (
            <div style={styles.calcPreview}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Total investment:</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: '700', color: 'var(--accent-green)' }}>
                ₹{(parseFloat(qty || 0) * parseFloat(avgPrice || 0)).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </span>
            </div>
          )}
        </form>
      </Modal>

      {/* Bulk Edit Modal */}
      <Modal
        isOpen={showBulkEdit}
        onClose={() => setShowBulkEdit(false)}
        title={`Edit ${Object.keys(bulkEdits).length} Holding(s)`}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setShowBulkEdit(false)}>Cancel</button>
            <button
              className="btn btn-primary"
              onClick={handleBulkSave}
              disabled={bulkSaving}
            >
              {bulkSaving ? 'Saving...' : <><Check size={14} /> Save All Changes</>}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
          {/* Table header */}
          <div style={styles.bulkEditHeader}>
            <span style={{ flex: '1 1 120px', minWidth: '80px' }}>Ticker</span>
            <span style={{ flex: '1 1 100px', minWidth: '80px' }}>Quantity</span>
            <span style={{ flex: '1 1 120px', minWidth: '90px' }}>Avg Buy Price (₹)</span>
            <span style={{ flex: '0 0 90px', textAlign: 'right' }}>Investment</span>
          </div>

          {/* Editable rows */}
          {Object.entries(bulkEdits).map(([tick, vals]) => {
            const inv = (parseFloat(vals.quantity || 0) * parseFloat(vals.avg_buy_price || 0))
            return (
              <div key={tick} style={styles.bulkEditRow}>
                <span style={{ flex: '1 1 120px', minWidth: '80px', fontFamily: 'var(--font-mono)', fontWeight: '700', color: 'var(--accent-green)', fontSize: '0.9rem' }}>
                  {tick}
                </span>
                <div style={{ flex: '1 1 100px', minWidth: '80px' }}>
                  <input
                    type="number"
                    className="form-input"
                    style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                    value={vals.quantity}
                    onChange={(e) => updateBulkEdit(tick, 'quantity', e.target.value)}
                    min="0.001"
                    step="any"
                  />
                </div>
                <div style={{ flex: '1 1 120px', minWidth: '90px' }}>
                  <input
                    type="number"
                    className="form-input"
                    style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                    value={vals.avg_buy_price}
                    onChange={(e) => updateBulkEdit(tick, 'avg_buy_price', e.target.value)}
                    min="0.01"
                    step="any"
                  />
                </div>
                <span style={{ flex: '0 0 90px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  ₹{inv > 0 ? inv.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '—'}
                </span>
              </div>
            )
          })}
        </div>
      </Modal>
    </div>
  )
}

// ── Portfolio Summary Bar ─────────────────────────────────────────────────────
function PortfolioSummary({ holdings, prices, loadingPrices, onRefreshPrices }) {
  const totalInvested = holdings.reduce((sum, h) => sum + h.quantity * h.avg_buy_price, 0)

  const pricedHoldings = holdings.filter((h) => prices[h.ticker]?.price)
  const totalCurrentValue = pricedHoldings.reduce((sum, h) => sum + prices[h.ticker].price * h.quantity, 0)
  const totalPnl = pricedHoldings.length > 0 ? totalCurrentValue - totalInvested : null
  const totalPnlPct = totalInvested > 0 && totalPnl !== null ? (totalPnl / totalInvested) * 100 : null

  const hasPrices = pricedHoldings.length > 0

  return (
    <div style={{
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0',
      padding: '14px 20px',
      borderBottom: '1px solid var(--border-color)',
      background: 'var(--bg-surface)',
    }}>
      <SummaryItem label="Invested" value={`₹${totalInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`} />
      <SummaryDivider />
      <SummaryItem
        label="Current Value"
        value={loadingPrices && !hasPrices ? '…' : hasPrices ? `₹${totalCurrentValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'}
        loading={loadingPrices && !hasPrices}
      />
      <SummaryDivider />
      <SummaryItem
        label="Total P&L"
        value={
          loadingPrices && totalPnl === null ? '…' :
          totalPnl !== null ? `${totalPnl >= 0 ? '+' : ''}₹${Math.abs(totalPnl).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '—'
        }
        sub={totalPnlPct !== null ? `${totalPnlPct >= 0 ? '+' : ''}${totalPnlPct.toFixed(2)}%` : null}
        color={totalPnl !== null ? (totalPnl >= 0 ? 'var(--accent-green)' : 'var(--accent-red)') : undefined}
        loading={loadingPrices && totalPnl === null}
      />
      <SummaryDivider />
      <SummaryItem
        label="Priced"
        value={`${pricedHoldings.length}/${holdings.length}`}
        loading={loadingPrices}
      />

      {/* Refresh prices button */}
      <button
        onClick={onRefreshPrices}
        disabled={loadingPrices}
        style={{
          marginLeft: 'auto', background: 'none', border: '1px solid var(--border-color)',
          borderRadius: '8px', padding: '6px 12px', cursor: loadingPrices ? 'not-allowed' : 'pointer',
          color: 'var(--accent-green)', fontSize: '0.72rem', fontFamily: 'var(--font-mono)',
          fontWeight: '700', display: 'flex', alignItems: 'center', gap: '5px',
          opacity: loadingPrices ? 0.5 : 1, transition: 'all 0.2s',
          letterSpacing: '0.05em',
        }}
        title="Refresh live prices"
      >
        <span style={{ display: 'inline-block', animation: loadingPrices ? 'spin 1s linear infinite' : 'none' }}>⟳</span>
        {loadingPrices ? 'LOADING...' : 'REFRESH'}
      </button>
    </div>
  )
}

function SummaryItem({ label, value, sub, color, loading }) {
  return (
    <div style={{ padding: '4px 16px', minWidth: '110px' }}>
      <div style={{ fontSize: '0.62rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '3px' }}>
        {label}
      </div>
      {loading ? (
        <div className="skeleton" style={{ height: '18px', width: '80px', borderRadius: '4px' }} />
      ) : (
        <>
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: '700', fontSize: '0.95rem', color: color || 'var(--text-primary)' }}>
            {value}
          </div>
          {sub && (
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: color || 'var(--text-muted)', opacity: 0.85, marginTop: '1px' }}>
              {sub}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function SummaryDivider() {
  return <div style={{ width: '1px', height: '36px', background: 'var(--border-color)', flexShrink: 0 }} />
}

const styles = {
  page: { minHeight: 'calc(100vh - 90px)', padding: '32px 24px' },
  container: { maxWidth: '1100px', margin: '0 auto' },
  header: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: '28px', flexWrap: 'wrap', gap: '16px',
  },
  runResultCard: {
    background: 'var(--accent-green-dim)',
    border: '1px solid rgba(52,211,153,0.25)',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '24px',
  },
  runResultRow: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,0.06)',
  },
  closeBtn: {
    background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', marginLeft: 'auto',
  },
  calcPreview: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    background: 'var(--bg-surface)', padding: '12px 16px', borderRadius: '8px',
    border: '1px solid var(--border-color)',
  },
  infoBox: {
    display: 'flex', gap: '14px', alignItems: 'flex-start',
    background: 'var(--bg-card)', border: '1px solid var(--border-color)',
    borderRadius: '12px', padding: '18px', marginTop: '20px',
  },
  bulkBar: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    background: 'rgba(52,211,153,0.06)', border: '1px solid rgba(52,211,153,0.2)',
    borderRadius: '10px', padding: '10px 16px', marginBottom: '16px',
    flexWrap: 'wrap', gap: '10px',
    animation: 'fadeInUp 0.2s ease',
  },
  bulkBarLeft: {
    display: 'flex', alignItems: 'center', gap: '10px',
    color: 'var(--accent-green)', fontSize: '0.85rem',
  },
  checkboxBtn: {
    background: 'none', border: 'none', cursor: 'pointer',
    padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: '4px', transition: 'background 0.15s',
  },
  bulkEditHeader: {
    display: 'flex', alignItems: 'center', gap: '12px',
    padding: '8px 4px', borderBottom: '1px solid var(--border-color)',
    fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)',
    textTransform: 'uppercase', letterSpacing: '0.08em',
  },
  bulkEditRow: {
    display: 'flex', alignItems: 'center', gap: '12px',
    padding: '10px 4px', borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  inlineInput: {
    padding: '6px 10px', fontSize: '0.85rem',
    width: '100px', fontFamily: 'var(--font-mono)',
  },
}
