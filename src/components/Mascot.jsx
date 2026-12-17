/**
 * Buddy — NiftyBuddy's mascot. A soft, breathing orb with two dot eyes
 * (inspired by the chat-assistant "dot"), drawn in CSS so it scales and animates cheaply.
 *
 * moods: idle | thinking | happy | concerned | sleepy | alert | wave
 *
 *   <Mascot mood="thinking" size={56} />
 *   <MascotSay mood="happy" title="All set!">Imported 12 stocks.</MascotSay>
 *   <MascotDots />   // three-dot "Buddy is working" loader
 */
export default function Mascot({ mood = 'idle', size = 48, className = '', style, label }) {
  return (
    <span
      className={`nb-mascot nb-mascot--${mood} ${className}`}
      style={{ '--m-size': `${size}px`, ...style }}
      role="img"
      aria-label={label || `Buddy (${mood})`}
    >
      <span className="nb-mascot__glow" />
      <span className="nb-mascot__body">
        <span className="nb-mascot__shine" />
        <span className="nb-mascot__eyes">
          <span className="nb-mascot__eye" />
          <span className="nb-mascot__eye" />
        </span>
        {(mood === 'happy' || mood === 'wave') && <span className="nb-mascot__cheeks"><i /><i /></span>}
      </span>
      {mood === 'thinking' && (
        <span className="nb-mascot__orbit"><i /><i /><i /></span>
      )}
      {mood === 'sleepy' && <span className="nb-mascot__zzz">z<span>z</span></span>}
      {mood === 'alert' && <span className="nb-mascot__ring" />}
    </span>
  )
}

/** Mascot with a speech bubble. */
export function MascotSay({ mood = 'idle', size = 52, title, children, actions, align = 'left', style, compact }) {
  return (
    <div className={`nb-say nb-say--${align}${compact ? ' nb-say--compact' : ''}`} style={style}>
      <Mascot mood={mood} size={size} />
      <div className="nb-say__bubble">
        {title && <div className="nb-say__title">{title}</div>}
        {children && <div className="nb-say__text">{children}</div>}
        {actions && <div className="nb-say__actions">{actions}</div>}
      </div>
    </div>
  )
}

/** Three breathing dots — the inline "working on it" indicator. */
export function MascotDots({ size = 8, label = 'Working…' }) {
  return (
    <span className="nb-dots" style={{ '--d-size': `${size}px` }} role="status" aria-label={label}>
      <i /><i /><i />
    </span>
  )
}

/** Centered loader for whole sections. */
export function MascotLoader({ text = 'Buddy is crunching the numbers…', size = 64, sub }) {
  return (
    <div className="nb-loader">
      <Mascot mood="thinking" size={size} />
      <div className="nb-loader__text">{text}</div>
      {sub && <div className="nb-loader__sub">{sub}</div>}
    </div>
  )
}
