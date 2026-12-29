import { useEffect, useState } from 'react'

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  loading = false,
  onClick,
}) {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    if (loading || typeof value !== 'number' || reducedMotion) return
    let frame
    const duration = 380
    const start = performance.now()
    const from = 0
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(Math.round(from + (value - from) * eased))
      if (progress < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, loading, reducedMotion])

  const renderedValue = reducedMotion ? value : displayValue

  return (
    <button
      type="button"
      className="adm-metric-card"
      onClick={onClick}
      disabled={!onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="adm-metric-card__top">
        <span className="adm-metric-card__label">{label}</span>
        {Icon && (
          <span
            className={`adm-metric-card__icon ${
              tone !== 'default' ? `adm-metric-card__icon--${tone}` : ''
            }`}
            aria-hidden="true"
          >
            <Icon size={18} />
          </span>
        )}
      </div>

      <span className="adm-metric-card__value">
        {loading ? '—' : typeof value === 'number' ? renderedValue.toLocaleString() : '—'}
      </span>

      {hint && <span className="adm-metric-card__hint">{hint}</span>}
    </button>
  )
}
