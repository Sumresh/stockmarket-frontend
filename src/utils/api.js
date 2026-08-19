import axios from 'axios'
import { supabase } from './supabase'

// ── Base URL ──────────────────────────────────────────────────
// Deployed backend on Vercel. Change to '/api' for local dev
// (vite.config.js proxies /api → http://localhost:8000).
const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://stockmarket-v1.vercel.app'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 60000,
})

// ── Interceptor: inject X-User-Id on every request ────────────
// The backend requires the logged-in user's UUID via X-User-Id
// on every user-scoped endpoint (/verdict, /portfolio, etc.).
api.interceptors.request.use(async (config) => {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.user?.id) {
      config.headers['X-User-Id'] = session.user.id
    }
  } catch {
    // Silently skip — unauthenticated requests will fail at the backend
  }
  return config
})

// ── Stock Verdict ─────────────────────────────────────────────
export const getVerdict = (ticker) =>
  api.post('/verdict', { ticker }).then((r) => r.data)

// ── AI Chat ───────────────────────────────────────────────────
export const sendChatMessage = (ticker, question) =>
  api.post('/chat', { ticker, question }).then((r) => r.data)

// ── Portfolio ─────────────────────────────────────────────────
export const getPortfolio = () =>
  api.get('/portfolio').then((r) => r.data)

export const addHolding = (ticker, quantity, avg_buy_price) =>
  api.post('/portfolio', { ticker, quantity, avg_buy_price }).then((r) => r.data)

export const deleteHolding = (ticker) =>
  api.delete(`/portfolio/${encodeURIComponent(ticker)}`).then((r) => r.data)

// Generic CSV import (other/unlisted brokers — needs real symbol column)
export const importCsvPortfolio = (csvText) =>
  api.post('/portfolio/import-csv', { csv_text: csvText }).then((r) => r.data)

// Groww CSV (recommended — resolves ticker via ISIN)
export const importGrowwCsv = (csvText) =>
  api.post('/portfolio/import-groww-csv', { csv_text: csvText }).then((r) => r.data)

// Groww API token (alternative — no file needed)
export const importGrowwPortfolio = (growwApiToken) =>
  api.post('/portfolio/import-groww', { groww_api_token: growwApiToken }).then((r) => r.data)

// Zerodha / Kite (XLSX — has direct Symbol column)
export const importZerodha = (fileBase64) =>
  api.post('/portfolio/import-zerodha', { file_base64: fileBase64 }).then((r) => r.data)

// INDmoney (PDF — resolves ticker via ISIN)
export const importIndmoney = (fileBase64) =>
  api.post('/portfolio/import-indmoney', { file_base64: fileBase64 }).then((r) => r.data)

// ── Wishlist ──────────────────────────────────────────────────
export const getWishlist = () =>
  api.get('/wishlist').then((r) => r.data)

export const addWishlistItem = (ticker, target_price = null, notes = null) =>
  api.post('/wishlist', { ticker, target_price, notes }).then((r) => r.data)

export const deleteWishlistItem = (ticker) =>
  api.delete(`/wishlist/${ticker}`).then((r) => r.data)

// ── Settings (BYOK keys + notification prefs) ─────────────────
export const getSettings = () =>
  api.get('/settings').then((r) => r.data)

export const saveSettings = (settings) =>
  api.post('/settings', settings).then((r) => r.data)

// ── Decision Log (scheduler history) ──────────────────────────
export const getDecisionLog = (limit = 50) =>
  api.get(`/decision-log?limit=${limit}`).then((r) => r.data)

// ── Run Portfolio Check ───────────────────────────────────────
export const runPortfolioCheck = (cronSecret, force = false) =>
  api
    .post(`/run-check?force=${force}`, null, {
      headers: { 'x-cron-secret': cronSecret },
    })
    .then((r) => r.data)

// ── Health ────────────────────────────────────────────────────
export const checkHealth = () =>
  api.get('/health').then((r) => r.data)

// ── Batch Stock Prices (CMP) ──────────────────────────────────
// Calls the backend /prices endpoint which uses yfinance.
// Returns: { TICKER: { price, prev_close, change_pct } }
export const getStockPrices = (tickers) =>
  api.post('/prices', { tickers }).then((r) => r.data).catch(() => ({}))

// Fallback: Yahoo Finance via proxy (/yf-proxy → query2.finance.yahoo.com)
// Proxy configured in vite.config.js (dev) and vercel.json (production).
// This avoids CORS — the server makes the request, not the browser.
export const getYahooPrice = async (ticker) => {
  try {
    const sym = encodeURIComponent(`${ticker}.NS`)
    // Use relative /yf-proxy path — proxied by Vite dev server or Vercel rewrites
    const url = `/yf-proxy/v8/finance/chart/${sym}?interval=1d&range=2d`
    const res = await fetch(url)
    if (!res.ok) return null
    const json = await res.json()
    const meta = json?.chart?.result?.[0]?.meta
    if (!meta) return null
    const price = parseFloat((meta.regularMarketPrice ?? 0).toFixed(2))
    const prev  = parseFloat((meta.chartPreviousClose ?? meta.regularMarketPrice ?? 0).toFixed(2))
    const change_pct = prev ? parseFloat((((price - prev) / prev) * 100).toFixed(2)) : 0
    if (!price) return null
    return { price, prev_close: prev, change_pct }
  } catch {
    return null
  }
}

export default api
