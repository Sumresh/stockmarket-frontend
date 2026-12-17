import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { ArrowRight, BellRing, LineChart, MessageSquare, Upload, Scale, Newspaper, Activity, Building2 } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import StockSearch from '../components/StockSearch'
import Logo from '../components/Logo'
import ScoreRing from '../components/ScoreRing'
import Mascot from '../components/Mascot'

export default function LandingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const open = (stock) => {
    const path = `/stock/${stock.symbol}`
    navigate(user ? path : `/auth?redirect=${encodeURIComponent(path)}`)
  }

  return (
    <div style={{ overflowX: 'hidden' }}>
      {/* Hero */}
      <section style={{ padding: '72px 24px 56px' }}>
        <div className="landing-hero" style={{ maxWidth: 1160, margin: '0 auto', display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 48, alignItems: 'center' }}>
          <div>
            <div className="section-heading">For Indian stock investors</div>
            <h1 style={{ fontSize: 'clamp(2.3rem, 5vw, 3.6rem)', lineHeight: 1.05, margin: '10px 0 18px' }}>
              Know when your stocks<br />need <span style={{ color: 'var(--accent-green)' }}>your attention.</span>
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.08rem', maxWidth: 540, lineHeight: 1.7 }}>
              NiftyBuddy scores every NSE stock on momentum, trend, fundamentals and news, explains exactly why,
              and emails you when something in your portfolio changes.
            </p>
            <div style={{ display: 'flex', gap: 12, margin: '28px 0 22px', flexWrap: 'wrap' }}>
              {user ? (
                <Link to="/dashboard" className="btn btn-primary btn-lg">Open dashboard <ArrowRight size={18} /></Link>
              ) : (
                <>
                  <Link to="/auth?tab=register" className="btn btn-primary btn-lg">Start free <ArrowRight size={18} /></Link>
                  <Link to="/auth" className="btn btn-ghost btn-lg">Sign in</Link>
                </>
              )}
            </div>
            <div style={{ maxWidth: 460 }}>
              <StockSearch id="hero-stock-search" value={search} onChange={setSearch} onSelect={open}
                placeholder="Look up a stock — e.g. TCS, Reliance, HDFC Bank" autoFocus={false} />
            </div>
          </div>

          {/* Product preview (illustrative) */}
          <div className="glass-card" style={{ padding: 24, position: 'relative', overflow: 'visible' }} aria-label="Example analysis">
            <Mascot mood="wave" size={64} style={{ position: 'absolute', top: -30, right: -18 }} label="Buddy, the NiftyBuddy mascot" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '1.2rem' }}>EXAMPLE</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Illustrative analysis</div>
              </div>
              <span className="badge badge-buy">Buy</span>
            </div>
            <div style={{ display: 'flex', gap: 22, alignItems: 'center' }}>
              <ScoreRing score={71} size={118} stroke={9} />
              <div style={{ flex: 1 }}>
                {[['Momentum', 78], ['Trend', 84], ['Fundamentals', 66], ['News', 58]].map(([k, v]) => (
                  <div key={k} style={{ marginBottom: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 4 }}>
                      <span>{k}</span><span style={{ fontFamily: 'var(--font-mono)' }}>{v}</span>
                    </div>
                    <div className="meter"><span style={{ width: `${v}%`, background: v >= 62 ? 'var(--accent-green)' : 'var(--accent-yellow)' }} /></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="callout callout-ok" style={{ marginTop: 16 }}>
              <BellRing size={15} color="var(--accent-green)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>Alert: 12-month momentum turned positive and price is above its 200-day average.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section style={{ padding: '56px 24px', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 36 }}>
            <div className="section-heading" style={{ justifyContent: 'center' }}>How the score works</div>
            <h2 style={{ fontSize: '2rem' }}>Four pillars. Every number shown.</h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 620, margin: '10px auto 0' }}>
              Fixed rules, not an AI's mood — the same data always gives the same answer, and you can see every factor behind it.
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}>
            {[
              [Activity, 'Momentum · 30%', '12-month price strength, and how it compares with NIFTY 50.'],
              [LineChart, 'Trend · 15%', 'Is the price above its 200-day average? No BUY calls in a downtrend.'],
              [Building2, 'Fundamentals · 40%', 'ROE, ROCE, sales and profit growth, valuation versus growth, debt.'],
              [Newspaper, 'News · 15%', 'Two weeks of headlines, plus red flags like fraud or regulator action.'],
            ].map(([Icon, t, d]) => (
              <div key={t} className="glass-card" style={{ padding: 22 }}>
                <div className="icon-chip" style={{ marginBottom: 14 }}><Icon size={18} /></div>
                <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>{t}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section style={{ padding: '56px 24px', background: 'rgba(255,255,255,0.015)', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28 }}>
          {[
            [BellRing, 'One digest, not spam', 'Checks run every 15 minutes in market hours. You get one email when a holding hits a stop-loss, the verdict flips, or there is material news — and never the same alert twice in a day.'],
            [Upload, 'Import in seconds', 'Drop in a CSV, Excel or PDF from any broker or demat statement. Buddy updates what changed and adds what\'s new.'],
            [MessageSquare, 'Ask follow-up questions', 'Chat about any stock. Answers use the same analysis and cite the actual numbers.'],
            [Scale, 'Honest about limits', 'We publish how the signals did historically — a small edge, not a crystal ball.'],
          ].map(([Icon, t, d]) => (
            <div key={t} style={{ display: 'flex', gap: 14 }}>
              <div className="icon-chip"><Icon size={18} /></div>
              <div>
                <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>{t}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', lineHeight: 1.65 }}>{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section style={{ padding: '72px 24px', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}><Mascot mood="happy" size={72} /></div>
        <h2 style={{ fontSize: '2.2rem', marginBottom: 12 }}>Stop checking charts all day.</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 28 }}>Sign in with Google and add your portfolio — it takes a minute.</p>
        <Link to={user ? '/dashboard' : '/auth?tab=register'} className="btn btn-primary btn-lg">
          {user ? 'Open dashboard' : 'Get started free'} <ArrowRight size={18} />
        </Link>
      </section>

      <footer style={{ borderTop: '1px solid var(--border-color)', padding: '28px 24px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
          <Logo size={24} />
          <p style={{ color: 'var(--text-muted)', fontSize: '0.76rem', maxWidth: 640 }}>
            NiftyBuddy provides educational signals derived from public market data. It is not a SEBI-registered investment adviser
            or research analyst, and nothing here is investment advice. Prices may be delayed. Past performance does not guarantee future results.
          </p>
        </div>
      </footer>
    </div>
  )
}
