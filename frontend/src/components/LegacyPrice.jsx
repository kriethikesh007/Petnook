import { formatListingPrice } from '../utils/format'

/**
 * Refined price display for marketplace listings.
 * Honestly distinguishes legacy listings without a confirmed ISO 4217 currency
 * without ever inferring or assigning a default currency.
 */
export function LegacyPrice({ price, currency = '', compact = false }) {
  const hasPrice = price !== null && price !== undefined && !Number.isNaN(Number(price))
  const code = String(currency || '').trim().toUpperCase()
  const hasCurrency = /^[A-Z]{3}$/.test(code)

  if (!hasPrice) {
    return (
      <span style={{ color: 'var(--pn-ink-muted)', fontSize: compact ? '0.84rem' : '0.96rem' }}>
        Price not provided
      </span>
    )
  }

  if (hasCurrency) {
    return (
      <span className={compact ? 'pet-card__price' : 'profile-callout__value'}>
        {formatListingPrice(price, code)}
      </span>
    )
  }

  const numeric = new Intl.NumberFormat('en').format(Number(price))

  if (compact) {
    return (
      <span
        className="pet-card__price pet-card__price--legacy"
        title="Contact the seller to confirm the currency."
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: '1px',
          padding: '6px 12px',
          background: 'var(--pn-ivory-deep)',
          border: '1px solid var(--pn-rule-strong)',
        }}
      >
        <strong style={{ lineHeight: 1.1 }}>{numeric}</strong>
        <span
          style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '0.68rem',
            fontWeight: 500,
            color: 'var(--pn-ink-soft)',
            letterSpacing: '0.01em',
          }}
        >
          Currency to be confirmed
        </span>
      </span>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <strong className="profile-callout__value">{numeric}</strong>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '0.88rem',
          fontWeight: 600,
          color: 'var(--pn-warning)',
        }}
      >
        <span aria-hidden="true">ⓘ</span>
        Currency to be confirmed
      </span>
      <span style={{ fontSize: '0.84rem', color: 'var(--pn-ink-soft)' }}>
        Contact the seller to confirm the currency.
      </span>
    </div>
  )
}
