import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      // Yahoo Finance CORS proxy — dev only
      // Browser calls /yf-proxy/... → Vite server → query2.finance.yahoo.com/...
      '/yf-proxy': {
        target: 'https://query2.finance.yahoo.com',
        changeOrigin: true,
        secure: true,
        rewrite: (path) => path.replace(/^\/yf-proxy/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; StockBuddy/1.0)',
        },
      },
    },
  },
})
