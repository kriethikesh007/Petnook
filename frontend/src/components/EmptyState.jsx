import { PawMark } from './Logo'

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: 'clamp(2.5rem, 6vw, 4.5rem) 1.5rem',
        gap: '14px',
        border: '1px solid var(--mp-border, #E5E5E5)',
        borderRadius: '22px',
        background: 'var(--mp-grey, #F5F5F5)',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '72px',
          height: '72px',
          borderRadius: '50%',
          background: '#FFFFFF',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 20px -10px rgba(11, 11, 11, 0.14)',
        }}
      >
        <PawMark size={34} color="var(--mp-red, #D0101A)" />
      </span>
      <h2
        style={{
          fontFamily: 'var(--font-heading)',
          fontSize: 'clamp(1.45rem, 2.8vw, 1.95rem)',
          fontWeight: 800,
          letterSpacing: '-0.025em',
          color: 'var(--mp-black, #0B0B0B)',
        }}
      >
        {title}
      </h2>
      {description && (
        <p style={{ maxWidth: '460px', color: 'var(--mp-text-secondary, #626262)', lineHeight: 1.55 }}>
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          className="mp-btn mp-btn--primary mp-btn--md"
          onClick={onAction}
          style={{ marginTop: '6px' }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
