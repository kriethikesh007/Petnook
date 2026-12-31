import './feedback.css'

export function LoadingState({ count = 4, label = 'Loading pets…' }) {
  return (
    <div className="mp-skeleton-grid" role="status" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="mp-skeleton-card" aria-hidden="true">
          <div className="mp-skeleton-card__media" />
          <div className="mp-skeleton-card__body">
            <div className="mp-skeleton-line mp-skeleton-line--title" />
            <div className="mp-skeleton-line mp-skeleton-line--meta" />
            <div className="mp-skeleton-line mp-skeleton-line--short" />
          </div>
        </div>
      ))}
    </div>
  )
}
