import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { NotificationProvider } from './contexts/NotificationContext'

import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import ToastContainer from './components/ToastContainer'

import LandingPage from './pages/LandingPage'
import AuthPage from './pages/AuthPage'
import AuthCallback from './pages/AuthCallback'
import Dashboard from './pages/Dashboard'
import PortfolioPage from './pages/PortfolioPage'
import WishlistPage from './pages/WishlistPage'
import StockPage from './pages/StockPage'
import VerdictPage from './pages/VerdictPage'
import ChatPage from './pages/ChatPage'
import SettingsPage from './pages/SettingsPage'
import NotificationsPage from './pages/NotificationsPage'
import DecisionLogPage from './pages/DecisionLogPage'
import IntradayPage from './pages/IntradayPage'

function Shell() {
  const { pathname } = useLocation()
  const bare = pathname.startsWith('/auth')   // full-screen auth pages: no navbar
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {!bare && <Navbar />}
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />

          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/portfolio" element={<ProtectedRoute><PortfolioPage /></ProtectedRoute>} />
          <Route path="/intraday" element={<ProtectedRoute><IntradayPage /></ProtectedRoute>} />
          <Route path="/wishlist" element={<ProtectedRoute><WishlistPage /></ProtectedRoute>} />
          <Route path="/stock" element={<ProtectedRoute><StockPage /></ProtectedRoute>} />
          <Route path="/stock/:ticker" element={<ProtectedRoute><StockPage /></ProtectedRoute>} />
          <Route path="/verdict/:ticker" element={<ProtectedRoute><VerdictPage /></ProtectedRoute>} />
          <Route path="/chat/:ticker" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/decision-log" element={<ProtectedRoute><DecisionLogPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <Shell />
          <ToastContainer />
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
