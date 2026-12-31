/**
 * Petnook V5.1 — Motion Playground Brand Identity
 * Original lowercase "petnook" wordmark paired with a clean vector paw mark.
 * - tone="on-red" / "light": White paw + White wordmark (for #D0101A red and #0B0B0B black surfaces)
 * - tone="on-white" / "dark": Red paw (#D0101A) + Carbon Black wordmark (#0B0B0B) (for white/grey surfaces)
 */

export function PawMark({ size = 28, color = 'currentColor', className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <g fill={color}>
        <ellipse cx="11.5" cy="18.5" rx="4.2" ry="5.5" transform="rotate(-20 11.5 18.5)" />
        <ellipse cx="19.8" cy="12" rx="4.1" ry="5.7" transform="rotate(-7 19.8 12)" />
        <ellipse cx="29" cy="12.2" rx="4.1" ry="5.7" transform="rotate(8 29 12.2)" />
        <ellipse cx="36.8" cy="19.2" rx="4.2" ry="5.5" transform="rotate(20 36.8 19.2)" />
        <path d="M24 21.5c-6.8 0-12.2 5.4-12.2 11.2 0 3.9 2.8 6.8 6.5 6.8 2.1 0 3.7-.9 5.7-.9s3.6.9 5.7.9c3.7 0 6.5-2.9 6.5-6.8 0-5.8-5.4-11.2-12.2-11.2Z" />
      </g>
    </svg>
  )
}

export function Logo({ size = 'md', tone = 'dark', compact = false }) {
  const isLight = tone === 'light' || tone === 'on-red' || tone === 'on-dark'
  const pawColor = isLight ? '#FFFFFF' : 'var(--mp-red, #D0101A)'
  const textColor = isLight ? '#FFFFFF' : 'var(--mp-black, #0B0B0B)'

  const markSize = size === 'sm' ? 24 : size === 'lg' ? 36 : 30
  const fontSize = size === 'sm' ? '1.3rem' : size === 'lg' ? '1.9rem' : '1.58rem'

  return (
    <span
      className="mp-logo"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'sm' ? '7px' : '9px',
        color: textColor,
        fontFamily: 'var(--font-heading)',
        fontWeight: 800,
        fontSize,
        letterSpacing: '-0.04em',
        lineHeight: 1,
        userSelect: 'none',
        whiteSpace: 'nowrap',
      }}
    >
      <PawMark size={markSize} color={pawColor} />
      {!compact && <span>petnook</span>}
    </span>
  )
}
