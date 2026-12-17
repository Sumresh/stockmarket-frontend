import { useRef, useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { Upload, FileText, ChevronDown, ChevronRight, ArrowLeft, Check } from 'lucide-react'
import Modal from './Modal'
import { MascotSay } from './Mascot'
import { previewImport, commitImport } from '../utils/api'

const ACCEPT = '.csv,.tsv,.txt,.xlsx,.xlsm,.xls,.ods,.pdf,text/csv,text/plain,application/pdf,' +
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel'
const MAX_BYTES = 10 * 1024 * 1024
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/** File -> base64. Old Excel / OpenDocument sheets are converted to .xlsx in the browser first. */
async function encodeFile(file) {
  if (/\.(xls|ods|numbers)$/i.test(file.name)) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
    return { name: file.name.replace(/\.\w+$/, '.xlsx'), b64: XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) }
  }
  const b64 = await new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = () => reject(new Error('Could not read the file.'))
    r.readAsDataURL(file)
  })
  return { name: file.name, b64 }
}

/**
 * One import flow for any broker: upload -> review (new / update / unchanged, ETFs, sold) -> done.
 * onDone() is called after a successful save so the page can refresh.
 */
export default function ImportWizard({ isOpen, onClose, onDone }) {
  const [step, setStep] = useState('upload')     // upload | review | done
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState(null)
  const [rows, setRows] = useState([])           // editable copy of preview.rows
  const [removeSet, setRemoveSet] = useState(new Set())
  const [showSkipped, setShowSkipped] = useState(false)
  const [result, setResult] = useState(null)
  const [over, setOver] = useState(false)
  const inputRef = useRef(null)

  const reset = () => {
    setStep('upload'); setBusy(false); setError(''); setFileName(''); setPreview(null); setRows([])
    setRemoveSet(new Set()); setShowSkipped(false); setResult(null)
  }
  const close = () => { reset(); onClose() }

  const handleFile = async (file) => {
    if (!file) return
    setError('')
    if (file.size > MAX_BYTES) { setError('That file is over 10 MB. Export just your holdings and try again.'); return }
    setFileName(file.name)
    setBusy(true)
    try {
      const { name, b64 } = await encodeFile(file)
      const p = await previewImport(name, b64)
      setPreview(p)
      setRows(p.rows.map((r) => ({ ...r, qtyText: String(r.quantity), priceText: String(r.avg_buy_price) })))
      setStep('review')
    } catch (e) {
      setError(e.message || 'Could not read that file.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const update = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const chosen = useMemo(() => rows.filter((r) => r.include), [rows])
  const invalid = chosen.some((r) => !(parseFloat(r.qtyText) > 0) || !(parseFloat(r.priceText) > 0))

  const save = async () => {
    setBusy(true); setError('')
    try {
      const res = await commitImport(
        chosen.map((r) => ({ ticker: r.ticker, quantity: parseFloat(r.qtyText), avg_buy_price: parseFloat(r.priceText) })),
        [...removeSet],
      )
      setResult(res); setStep('done'); onDone?.(res)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const c = preview?.counts || {}
  const stocks = rows.filter((r) => r.kind === 'equity').length
  const title = step === 'upload' ? 'Import holdings' : step === 'review' ? 'Review before importing' : 'Import complete'

  const footer = step === 'upload' ? (
    <button className="btn btn-ghost" onClick={close}>Cancel</button>
  ) : step === 'review' ? (
    <>
      <button className="btn btn-ghost" onClick={reset} disabled={busy}><ArrowLeft size={14} /> Different file</button>
      <button className="btn btn-primary" onClick={save} disabled={busy || invalid || (!chosen.length && !removeSet.size)}>
        {busy ? 'Saving…' : <><Check size={14} /> {saveLabel(chosen, removeSet)}</>}
      </button>
    </>
  ) : (
    <button className="btn btn-primary" onClick={close}>Done</button>
  )

  return (
    <Modal isOpen={isOpen} onClose={close} title={title} footer={footer} width={step === 'review' ? 920 : 560}>
      <div className="import-steps" aria-hidden="true">
        <span className="on" /><span className={step !== 'upload' ? 'on' : ''} /><span className={step === 'done' ? 'on' : ''} />
      </div>

      {step === 'upload' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <MascotSay mood={busy ? 'thinking' : error ? 'concerned' : 'wave'} size={50}
            title={busy ? `Reading ${fileName}…` : error ? "Hmm, that didn't work" : 'Drop in any holdings file'}>
            {busy ? 'Finding your stocks, matching them to NSE symbols and comparing with your portfolio.'
              : error ? error
              : <>CSV, Excel, PDF or text, from any broker or your CDSL/NSDL statement. Existing stocks get updated,
                new ones get added, and nothing is saved until you check it.</>}
          </MascotSay>
          <label
            className={`drop-zone${over ? ' is-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); handleFile(e.dataTransfer.files?.[0]) }}
            style={busy ? { pointerEvents: 'none', opacity: 0.6 } : undefined}
          >
            <Upload size={26} color="var(--accent-green)" />
            <div style={{ fontWeight: 600 }}>{busy ? 'Working…' : 'Drag a file here or click to choose'}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>.csv · .xlsx · .xls · .pdf · .txt · .tsv · .ods (up to 10 MB)</div>
            <input ref={inputRef} type="file" accept={ACCEPT} hidden disabled={busy}
              onChange={(e) => handleFile(e.target.files?.[0])} />
          </label>
          <details style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            <summary style={{ cursor: 'pointer' }}>What does the file need?</summary>
            <p style={{ marginTop: 8, lineHeight: 1.6 }}>
              One row per stock, with a column for the stock (symbol, ISIN <em>or</em> company name), the
              quantity, and your average/buy price (or the invested amount). Header rows, totals and extra columns
              are fine. Mutual funds and bonds are left out. ETFs (like SILVERBEES or NIFTYBEES) are shown so you
              can choose whether to track them.
            </p>
          </details>
        </div>
      )}

      {step === 'review' && preview && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <MascotSay mood={preview.warnings.length ? 'concerned' : 'happy'} size={46} compact
            title={stocks ? `Found ${stocks} stock${stocks === 1 ? '' : 's'} in ${fileName}` : `No stocks found in ${fileName}`}>
            {[c.new && `${c.new} new`, c.update && `${c.update} to update`, c.same && `${c.same} unchanged`,
              c.non_stock && `${c.non_stock} ETF${c.non_stock > 1 ? 's' : ''} (off by default)`,
              preview.skipped.length && `${preview.skipped.length} skipped`].filter(Boolean).join(' · ') || 'Nothing to import.'}
            {preview.warnings.map((w) => <div key={w} style={{ color: 'var(--accent-yellow)', marginTop: 4 }}>⚠ {w}</div>)}
          </MascotSay>

          {rows.length > 0 && (
            <div style={{ maxHeight: '44vh', overflow: 'auto', border: '1px solid var(--border-color)', borderRadius: 12 }}>
              <table className="import-table">
                <thead>
                  <tr>
                    <th style={{ width: 34 }}>
                      <input type="checkbox" aria-label="Select all stocks"
                        checked={rows.filter((r) => r.status !== 'same').every((r) => r.include)}
                        onChange={(e) => setRows((rs) => rs.map((r) => (r.status === 'same' ? r : { ...r, include: e.target.checked })))} />
                    </th>
                    <th>Stock</th><th>Status</th><th>Quantity</th><th>Avg price</th><th style={{ textAlign: 'right' }}>Invested</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const q = parseFloat(r.qtyText) || 0
                    const p = parseFloat(r.priceText) || 0
                    return (
                      <tr key={r.ticker} className={r.include ? '' : 'is-off'}>
                        <td><input type="checkbox" checked={r.include} aria-label={`Import ${r.ticker}`}
                          onChange={(e) => update(i, { include: e.target.checked })} /></td>
                        <td>
                          <div style={{ fontFamily: 'var(--font-code)', fontWeight: 700, color: 'var(--accent-green)' }}>{r.ticker}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            title={`Matched by ${r.matched_via} from “${r.source_label}”${r.lots > 1 ? ` · ${r.lots} lots combined` : ''}`}>
                            {r.name || r.source_label}{r.lots > 1 ? ` · ${r.lots} lots` : ''}
                          </div>
                        </td>
                        <td>
                          {r.kind !== 'equity'
                            ? <span className="status-chip" data-s="etf" title="ETFs have no company fundamentals; Buddy only tracks their price.">{r.kind}</span>
                            : <span className="status-chip" data-s={r.status}>{r.status === 'same' ? 'unchanged' : r.status}</span>}
                        </td>
                        <td>
                          <input className="form-input" type="number" min="0" step="any" value={r.qtyText}
                            onChange={(e) => update(i, { qtyText: e.target.value, include: true })} aria-label={`${r.ticker} quantity`} />
                          {r.current && r.current.quantity !== q && <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>was {r.current.quantity}</div>}
                        </td>
                        <td>
                          <input className="form-input" type="number" min="0" step="any" value={r.priceText}
                            onChange={(e) => update(i, { priceText: e.target.value, include: true, price_estimated: false })} aria-label={`${r.ticker} average price`} />
                          {r.price_estimated && <div style={{ fontSize: '0.68rem', color: 'var(--accent-yellow)' }}>estimated · check</div>}
                          {!r.price_estimated && r.current && Math.abs(r.current.avg_buy_price - p) > 0.009 &&
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>was {inr(r.current.avg_buy_price)}</div>}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-code)', color: 'var(--text-secondary)' }}>{inr(q * p)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {preview.missing_from_file.length > 0 && (
            <div className="glass-card" style={{ padding: '12px 14px' }}>
              <div style={{ fontWeight: 600, fontSize: '0.86rem', marginBottom: 4 }}>
                In your portfolio but not in this file
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                Sold these? Tick to remove them. Leave unticked to keep them (for example, if this file is from a second broker).
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {preview.missing_from_file.map((m) => (
                  <label key={m.ticker} className="chip-link" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer',
                    ...(removeSet.has(m.ticker) ? { borderColor: 'var(--accent-red)', color: 'var(--accent-red)' } : {}) }}>
                    <input type="checkbox" checked={removeSet.has(m.ticker)} onChange={() => setRemoveSet((s) => {
                      const n = new Set(s)
                      if (n.has(m.ticker)) n.delete(m.ticker)
                      else n.add(m.ticker)
                      return n
                    })} />
                    {m.ticker}
                    {removeSet.has(m.ticker) && <span className="status-chip" data-s="sell">remove</span>}
                  </label>
                ))}
              </div>
            </div>
          )}

          {preview.skipped.length > 0 && (
            <div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowSkipped(!showSkipped)}>
                {showSkipped ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {preview.skipped.length} row(s) not imported
              </button>
              {showSkipped && (
                <ul style={{ margin: '8px 0 0 18px', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.7 }}>
                  {preview.skipped.map((s, i) => <li key={i}><strong style={{ color: 'var(--text-secondary)' }}>{s.label || '(blank)'}</strong> — {s.reason}</li>)}
                </ul>
              )}
            </div>
          )}

          {preview.tables?.length > 0 && (
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <FileText size={12} /> Read from {preview.tables.map((t) => `${t.where} (${t.rows} rows)`).join(', ')}
            </div>
          )}
          {error && <div style={{ color: 'var(--accent-red)', fontSize: '0.84rem' }}>{error}</div>}
        </div>
      )}

      {step === 'done' && result && (
        <MascotSay mood="happy" size={64} align="center" title="Your portfolio is up to date!">
          {[result.added && `${result.added} added`, result.updated && `${result.updated} updated`,
            result.removed?.length && `${result.removed.length} removed (${result.removed.join(', ')})`].filter(Boolean).join(' · ') || 'No changes were needed.'}
          <div style={{ marginTop: 6 }}>I'll keep an eye on them during market hours.</div>
        </MascotSay>
      )}
    </Modal>
  )
}

function saveLabel(chosen, removeSet) {
  const n = chosen.length
  const parts = []
  if (n) parts.push(`Import ${n} stock${n === 1 ? '' : 's'}`)
  if (removeSet.size) parts.push(`remove ${removeSet.size}`)
  return parts.join(' & ') || 'Import'
}
