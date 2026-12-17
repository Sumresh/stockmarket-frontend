import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard, Briefcase, Bell, Settings, LogOut, ChevronDown, Menu, X, Star, History, Search, CandlestickChart, Timer,
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useNotifications } from '../contexts/NotificationContext'
import { getMarket } from '../utils/api'
import GlobalSearch from './GlobalSearch'
import Logo from './Logo'
import Mascot from './Mascot'

export function isMarketOpen(now = new Date()) {
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const mins = ist.getHours() * 60 + ist.getMinutes()
  const day = ist.getDay()
  return day >= 1 && day <= 5 && mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30
}

function MarketStrip() {
  const [data, setData] = useState(null)
  useEffect(() => {
    let alive = true
    const load = () => getMarket().then((d) => alive && setData(d)).catch(() => {})
    load()
    const t = setInterval(load, 60000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const open = isMarketOpen()
  return (
    <div className="market-strip">
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: open ? 'var(--accent-green)' : 'var(--text-muted)', fontWeight: 600 }}>
        <Mascot mood={open ? 'idle' : 'sleepy'} size={16} label={open ? 'Market open' : 'Market closed'} /> {open ? 'Market open' : 'Market closed'}
      </span>
      {data ? Object.entries(data).map(([name, q]) => (
        <span key={name}>
          <b>{name}</b>{q.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}{' '}
          <span className={q.change_pct >= 0 ? 'positive' : 'negative'}>
            {q.change_pct >= 0 ? '▲' : '▼'} {Math.abs(q.change_pct).toFixed(2)}%
          </span>
        </span>
      )) : <span>Loading indices…</span>}
      <span style={{ opacity: 0.7 }}>· prices ~15 min delayed</span>
    </div>
  )
}

export function Avatar({ user, size = 30 }) {
  const [broken, setBroken] = useState(false)
  if (user?.avatar && !broken) {
    return <img src={user.avatar} alt="" width={size} height={size} referrerPolicy="no-referrer"
      onError={() => setBroken(true)} style={{ borderRadius: '50%', objectFit: 'cover' }} />
  }
  return (
    <span style={{
      width: size, height: size, borderRadius: '50%', display: 'grid', placeItems: 'center',
      background: 'linear-gradient(135deg,#5eead4,#10b981)', color: 'var(--on-accent)', fontWeight: 700, fontSize: size * 0.42,
    }}>
      {(user?.name || 'U').charAt(0).toUpperCase()}
    </span>
  )
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [dropOpen, setDropOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const dropRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true) }
    }
    const onClick = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [])

  useEffect(() => { setMenuOpen(false); setDropOpen(false) }, [location.pathname])

  const handleLogout = async () => { await logout(); navigate('/') }

  const links = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/stock', label: 'Stocks', icon: CandlestickChart },
    { to: '/portfolio', label: 'Portfolio', icon: Briefcase },
    { to: '/intraday', label: 'Intraday', icon: Timer },
    { to: '/wishlist', label: 'Watchlist', icon: Star },
    { to: '/decision-log', label: 'Checks', icon: History },
    { to: '/notifications', label: 'Alerts', icon: Bell, badge: unreadCount },
  ]

  return (
    <>
      <nav style={styles.nav}>
        <div style={styles.bar} className="nav-container">
          <Logo size={28} to={user ? '/dashboard' : '/'} />

          {user && (
            <div style={styles.links} className="nav-desktop-links">
              {links.map(({ to, label, icon: Icon, badge }) => (
                <NavLink key={to} to={to} style={({ isActive }) => ({ ...styles.link, ...(isActive ? styles.linkActive : {}) })}>
                  <Icon size={15} /> {label}
                  {badge > 0 && <span style={styles.badge}>{badge > 9 ? '9+' : badge}</span>}
                </NavLink>
              ))}
            </div>
          )}

          <div style={styles.right}>
            {user && (
              <button className="nav-search-trigger" style={styles.search} onClick={() => setSearchOpen(true)} aria-label="Search stocks">
                <Search size={15} />
                <span className="nav-search-text">Search stocks</span>
                <kbd className="nav-search-kbd">Ctrl K</kbd>
              </button>
            )}
            {user ? (
              <>
                <div style={{ position: 'relative' }} ref={dropRef}>
                  <button style={styles.userBtn} onClick={() => setDropOpen(!dropOpen)} aria-haspopup="menu" aria-expanded={dropOpen}>
                    <Avatar user={user} size={28} />
                    <span className="nav-username" style={{ fontSize: '0.85rem', fontWeight: 600 }}>{user.name?.split(' ')[0]}</span>
                    <ChevronDown size={14} style={{ color: 'var(--text-muted)', transform: dropOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                  </button>
                  {dropOpen && (
                    <div style={styles.dropdown} role="menu">
                      <div style={{ padding: '14px 16px', display: 'flex', gap: 10, alignItems: 'center' }}>
                        <Avatar user={user} size={36} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{user.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
                        </div>
                      </div>
                      <div style={styles.divider} />
                      <button style={styles.dropItem} onClick={() => navigate('/settings')}><Settings size={15} /> Settings & alerts</button>
                      <div style={styles.divider} />
                      <button style={{ ...styles.dropItem, color: 'var(--accent-red)' }} onClick={handleLogout}><LogOut size={15} /> Sign out</button>
                    </div>
                  )}
                </div>
                <button className="nav-menu-btn" style={styles.menuBtn} onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
                  {menuOpen ? <X size={22} /> : <Menu size={22} />}
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <Link to="/auth" className="btn btn-ghost btn-sm">Sign in</Link>
                <Link to="/auth?tab=register" className="btn btn-primary btn-sm">Get started</Link>
              </div>
            )}
          </div>
        </div>
        <div style={styles.stripWrap}><div style={{ maxWidth: 1280, margin: '0 auto' }}><MarketStrip /></div></div>
      </nav>

      {menuOpen && user && (
        <div style={styles.mobileMenu}>
          {[...links, { to: '/settings', label: 'Settings', icon: Settings }].map(({ to, label, icon: Icon, badge }) => (
            <NavLink key={to} to={to} style={({ isActive }) => ({ ...styles.mobileLink, ...(isActive ? styles.linkActive : {}) })}>
              <Icon size={18} /> <span style={{ flex: 1 }}>{label}</span>
              {badge > 0 && <span style={styles.badge}>{badge}</span>}
            </NavLink>
          ))}
          <div style={styles.divider} />
          <button style={{ ...styles.mobileLink, width: '100%', border: 'none', background: 'none', color: 'var(--accent-red)', cursor: 'pointer' }} onClick={handleLogout}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      )}

      <GlobalSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}

const styles = {
  nav: {
    position: 'sticky', top: 0, zIndex: 100,
    background: 'rgba(10,14,21,0.82)', backdropFilter: 'saturate(140%) blur(16px)',
    borderBottom: '1px solid var(--border-color)',
  },
  bar: {
    maxWidth: 1280, margin: '0 auto', padding: '0 24px', height: 60,
    display: 'flex', alignItems: 'center', gap: 24,
  },
  links: { display: 'flex', alignItems: 'center', gap: 2, flex: 1 },
  link: {
    display: 'flex', alignItems: 'center', gap: 7, padding: '7px 12px', borderRadius: 8,
    color: 'var(--text-secondary)', fontSize: '0.86rem', fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap',
  },
  linkActive: { color: 'var(--text-primary)', background: 'rgba(255,255,255,0.06)' },
  badge: {
    background: 'var(--accent-red)', color: '#fff', fontSize: '0.62rem', fontWeight: 700,
    padding: '1px 6px', borderRadius: 99, minWidth: 16, textAlign: 'center',
  },
  right: { display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' },
  search: {
    display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-surface)',
    border: '1px solid var(--border-color)', borderRadius: 9, padding: '7px 12px',
    cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.84rem',
  },
  userBtn: {
    display: 'flex', alignItems: 'center', gap: 8, background: 'transparent',
    border: '1px solid var(--border-color)', borderRadius: 99, padding: '3px 10px 3px 3px',
    cursor: 'pointer', color: 'var(--text-primary)',
  },
  dropdown: {
    position: 'absolute', top: 'calc(100% + 8px)', right: 0, background: 'var(--bg-modal)',
    border: '1px solid var(--border-strong)', borderRadius: 12, boxShadow: 'var(--shadow-elevated)',
    minWidth: 240, overflow: 'hidden', zIndex: 200, animation: 'fadeInUp .15s ease',
  },
  divider: { height: 1, background: 'var(--border-color)' },
  dropItem: {
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '11px 16px',
    background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '0.86rem', cursor: 'pointer', textAlign: 'left',
  },
  menuBtn: {
    display: 'none', background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer',
    padding: 6, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
  },
  stripWrap: { padding: '5px 24px', borderTop: '1px solid rgba(148,163,184,0.06)', background: 'rgba(0,0,0,0.15)' },
  mobileMenu: {
    position: 'fixed', top: 92, left: 0, right: 0, background: 'var(--bg-modal)',
    borderBottom: '1px solid var(--border-color)', zIndex: 90, padding: '8px 0',
    boxShadow: '0 16px 40px rgba(0,0,0,.6)', animation: 'fadeInUp .15s ease',
  },
  mobileLink: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '13px 20px', color: 'var(--text-secondary)',
    fontSize: '0.95rem', fontWeight: 500, textDecoration: 'none',
  },
}
