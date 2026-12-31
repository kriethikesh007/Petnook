/**
 * Brand wordmark: crisp folded-paper origami dog mark + lowercase HTML "petnook".
 * Supports tone="dark" (plum on ivory) and tone="light" (cream/apricot on midnight burgundy).
 */
export function Logo({ size = 'md', tone = 'dark' }) {
  const markSize = size === 'sm' ? 30 : 38
  const isLight = tone === 'light'

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'sm' ? '8px' : '11px',
        color: isLight ? 'var(--pn-ivory)' : 'var(--pn-plum)',
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize: size === 'sm' ? '1.3rem' : '1.52rem',
        letterSpacing: '-0.025em',
        lineHeight: 1,
      }}
    >
      <svg
        width={markSize}
        height={Math.round(markSize * 0.78)}
        viewBox="0 0 46 34"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <path d="M2 28 16 14 20 30Z" fill={isLight ? '#EBCAC7' : '#C67B7B'} />
        <path d="M16 14 29 3 31 20Z" fill={isLight ? '#FAF4EB' : '#DFC5B8'} />
        <path d="M29 3 44 26 20 21Z" fill={isLight ? '#F5B879' : '#4A1835'} />
        <path d="M16 14 20 21 20 30Z" fill={isLight ? '#DED1E5' : '#6A2648'} />
        <path d="M20 21 31 20 29 3Z" fill={isLight ? '#FFF9F1' : '#8C3B59'} opacity="0.5" />
      </svg>
      <span>petnook</span>
    </span>
  )
}
