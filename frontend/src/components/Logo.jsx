/**
 * Brand wordmark: crisp folded-paper origami burgundy mark + lowercase HTML "petnook".
 * Rendered as multi-facet SVG for zero background seams and razor-sharp rendering on every surface.
 */
export function Logo({ size = 'md' }) {
  const markSize = size === 'sm' ? 30 : 38

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: size === 'sm' ? '8px' : '11px',
        color: 'var(--pn-burgundy)',
        fontWeight: 700,
        fontSize: size === 'sm' ? '1.3rem' : '1.52rem',
        letterSpacing: '-0.03em',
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
        <path d="M2 28 16 14 20 30Z" fill="#B55A6B" />
        <path d="M16 14 29 3 31 20Z" fill="#D58B97" />
        <path d="M29 3 44 26 20 21Z" fill="#5B1026" />
        <path d="M16 14 20 21 20 30Z" fill="#7D263E" />
        <path d="M20 21 31 20 29 3Z" fill="#8C2F47" opacity="0.45" />
      </svg>
      <span>petnook</span>
    </span>
  )
}
