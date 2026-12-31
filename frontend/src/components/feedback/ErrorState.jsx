import { RefreshIcon } from '../Icons'
import './feedback.css'

export function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this content right now. Please try again.',
  onRetry = null,
  retryLabel = 'Try again',
}) {
  return (
    <div className="mp-state-box mp-state-box--error" role="alert">
      <h3 className="mp-state-box__title">{title}</h3>
      <p className="mp-state-box__desc">{description}</p>
      {onRetry && (
        <button type="button" className="mp-btn mp-btn--black mp-btn--md" onClick={onRetry}>
          <RefreshIcon size={16} />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  )
}
