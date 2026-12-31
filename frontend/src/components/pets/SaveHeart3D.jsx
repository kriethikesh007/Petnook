import { useState } from 'react'
import './SaveHeart3D.css'

/**
 * SaveHeart3D — Tactile glossy 3D-shaded red heart save button.
 * Fires a crisp spring-pop microinteraction when toggled.
 */
export function SaveHeart3D({
  saved = false,
  busy = false,
  onToggle,
  label = 'Save pet',
  size = 24,
  className = '',
}) {
  const [popKey, setPopKey] = useState(0)

  return (
    <button
      type="button"
      className={`mp-save-heart ${saved ? 'is-saved' : ''} ${popKey > 0 ? 'is-popping' : ''} ${className}`.trim()}
      aria-label={label}
      aria-pressed={saved}
      disabled={busy}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!busy && onToggle) {
          if (!saved) setPopKey((k) => k + 1)
          onToggle()
        }
      }}
    >
      <svg
        key={popKey}
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="mp-save-heart__svg"
      >
        <defs>
          <radialGradient id="mpHeart3dGrad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FF525B" />
            <stop offset="48%" stopColor="#E31320" />
            <stop offset="100%" stopColor="#9A0810" />
          </radialGradient>
        </defs>
        <path
          d="M14 24.1 12.4 22.65C6.75 17.5 3 14.1 3 9.95 3 6.55 5.65 3.9 9.05 3.9c1.92 0 3.76.9 4.95 2.31A6.6 6.6 0 0 1 18.95 3.9C22.35 3.9 25 6.55 25 9.95c0 4.15-3.75 7.55-9.4 12.71L14 24.1Z"
          fill={saved ? 'url(#mpHeart3dGrad)' : 'rgba(255,255,255,0.9)'}
          stroke={saved ? '#9A0810' : '#0B0B0B'}
          strokeWidth={saved ? '0.6' : '1.75'}
          strokeLinejoin="round"
        />
        {saved && (
          <ellipse
            cx="9.5"
            cy="8.6"
            rx="2.3"
            ry="1.2"
            transform="rotate(-28 9.5 8.6)"
            fill="rgba(255,255,255,0.52)"
          />
        )}
      </svg>
    </button>
  )
}
