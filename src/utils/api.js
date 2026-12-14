import axios from 'axios'
import { supabase } from './supabase'

// Deployed backend. For local dev set VITE_API_BASE_URL=/api
// (vite.config.js proxies /api → http://localhost:8000).
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://stockmarket-v1.vercel.app'

const api = axios.create({ baseURL: BASE_URL, timeout: 70000 })

// ── Auth: send the Supabase access token; the backend verifies it ──
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

// Turn backend errors into readable messages: err.message is what to show users.
api.interceptors.response.use(
  (r) => r,
  (err) => {
    const detail = err.response?.data?.detail
    if (typeof detail === 'string') err.message = detail
    else if (err.code === 'ECONNABORTED') err.message = 'The server took too long to respond. Please try again.'
    else if (!err.response) err.message = 'Cannot reach the server. Check your connection and try again.'
    if (err.response?.status === 401) window.dispatchEvent(new Event('auth:expired'))
    return Promise.reject(err)
  },
)

// ── Analysis & chat ───────────────────────────────────────────
export const getVerdict = (ticker, refresh = false) =>
  api.post('/verdict', { ticker, refresh }).then((r) => r.data)

export const sendChatMessage = (ticker, question, history = []) =>
  api.post('/chat', { ticker, question, history }).then((r) => r.data)

// ── Portfolio ─────────────────────────────────────────────────
export const getPortfolio = () => api.get('/portfolio').then((r) => r.data)

export const addHolding = (ticker, quantity, avg_buy_price) =>
  api.post('/portfolio', { ticker, quantity, avg_buy_price }).then((r) => r.data)

export const deleteHolding = (ticker) =>
  api.delete(`/portfolio/${encodeURIComponent(ticker)}`).then((r) => r.data)

export const importCsvPortfolio = (csvText) =>
  api.post('/portfolio/import-csv', { csv_text: csvText }).then((r) => r.data)

export const importGrowwCsv = (csvText) =>
  api.post('/portfolio/import-groww-csv', { csv_text: csvText }).then((r) => r.data)

export const importGrowwPortfolio = (growwApiToken) =>
  api.post('/portfolio/import-groww', { groww_api_token: growwApiToken }).then((r) => r.data)

export const importZerodha = (fileBase64) =>
  api.post('/portfolio/import-zerodha', { file_base64: fileBase64 }).then((r) => r.data)

export const importIndmoney = (fileBase64) =>
  api.post('/portfolio/import-indmoney', { file_base64: fileBase64 }).then((r) => r.data)

// ── Wishlist ──────────────────────────────────────────────────
export const getWishlist = () => api.get('/wishlist').then((r) => r.data)

/**
 * Add or update a watchlist stock. Pass a ticker string, or an object:
 * { ticker, watch_price, target_price (alert if falls to), alert_above, alert_pct, notes }.
 * watch_price defaults to the current price on the server.
 */
export const addWishlistItem = (item) =>
  api.post('/wishlist', typeof item === 'string' ? { ticker: item } : item).then((r) => r.data)

/** Similar (same-industry) stocks to what you watch or hold. */
export const getWishlistSuggestions = () => api.get('/wishlist/suggestions').then((r) => r.data)

// ── Stock explorer ────────────────────────────────────────────
export const getStockProfile = (ticker) =>
  api.get(`/stock/${encodeURIComponent(ticker)}`).then((r) => r.data)

export const getStockHistory = (ticker, range = '1Y') =>
  api.get(`/stock/${encodeURIComponent(ticker)}/history`, { params: { range } }).then((r) => r.data)

export const deleteWishlistItem = (ticker) =>
  api.delete(`/wishlist/${encodeURIComponent(ticker)}`).then((r) => r.data)

// ── Settings & alerts ─────────────────────────────────────────
export const getSettings = () => api.get('/settings').then((r) => r.data)

export const saveSettings = (settings) => api.post('/settings', settings).then((r) => r.data)

export const sendTestNotification = () => api.post('/me/test-notification').then((r) => r.data)

/** Check MY holdings/wishlist now and email any new alerts (no secret needed). */
export const runMyCheck = () => api.post('/me/run-check').then((r) => r.data)

export const getDecisionLog = (limit = 50) =>
  api.get(`/decision-log?limit=${limit}`).then((r) => r.data)

// ── Market data ───────────────────────────────────────────────
export const checkHealth = () => api.get('/health').then((r) => r.data)

/** { 'NIFTY 50': {price, prev_close, change_pct}, SENSEX: …, 'BANK NIFTY': … } */
export const getMarket = () => api.get('/market').then((r) => r.data)

/** { TICKER: { price, prev_close, change_pct } } */
export const getStockPrices = (tickers) =>
  api.post('/prices', { tickers }).then((r) => r.data).catch(() => ({}))

// Fallback for the portfolio page (proxied via vite/vercel config).
export const getYahooPrice = async (ticker) => {
  try {
    const sym = encodeURIComponent(`${ticker}.NS`)
    const res = await fetch(`/yf-proxy/v8/finance/chart/${sym}?interval=1d&range=2d`)
    if (!res.ok) return null
    const meta = (await res.json())?.chart?.result?.[0]?.meta
    if (!meta?.regularMarketPrice) return null
    const price = +meta.regularMarketPrice.toFixed(2)
    const prev = +(meta.chartPreviousClose ?? price).toFixed(2)
    return { price, prev_close: prev, change_pct: prev ? +(((price - prev) / prev) * 100).toFixed(2) : 0 }
  } catch {
    return null
  }
}

export default api
