import { getSpeciesAsset } from '../utils/format'

export function EmptyState({
  title,
  description,
  species = 'CAT',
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
        border: '1px solid var(--pn-rule)',
        borderRadius: '20px',
        background: 'rgba(255, 253, 249, 0.72)',
      }}
    >
      <img
        src={getSpeciesAsset(species)}
        alt=""
        className="origami-blend"
        style={{ width: '92px', height: '92px', objectFit: 'contain', opacity: 0.88 }}
      />
      <h2
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(1.5rem, 3vw, 2rem)',
          fontWeight: 500,
          color: 'var(--pn-burgundy)',
        }}
      >
        {title}
      </h2>
      {description && (
        <p style={{ maxWidth: '460px', color: 'var(--pn-ink-soft)', lineHeight: 1.55 }}>
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn-primary"
          onClick={onAction}
          style={{ marginTop: '6px' }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
