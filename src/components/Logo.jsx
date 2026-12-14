import { Link } from 'react-router-dom'

/** NiftyBuddy wordmark: rising-line mark + name. */
export default function Logo({ size = 30, to = null, showText = true }) {
  const mark = (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: size * 0.32 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id="nb-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5eead4" />
            <stop offset="1" stopColor="#10b981" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill="url(#nb-g)" />
        <path d="M7 21.5l5.5-5.5 4 4L25 11.5" fill="none" stroke="#052e1f" strokeWidth="2.8"
          strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="11.5" r="2.2" fill="#052e1f" />
      </svg>
      {showText && (
        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: size * 0.6, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
          Nifty<span style={{ color: 'var(--accent-green)' }}>Buddy</span>
        </span>
      )}
    </span>
  )
  return to ? <Link to={to} style={{ textDecoration: 'none' }} aria-label="NiftyBuddy home">{mark}</Link> : mark
}
