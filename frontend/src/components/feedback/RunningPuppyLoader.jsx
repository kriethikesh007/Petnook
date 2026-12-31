import { Logo, PawMark } from '../Logo'
import { useMotionPreference } from '../../hooks/useMotionPreference'
import './feedback.css'

const PHASE_COPY = {
  init: 'Getting ready…',
  search: 'Finding pets…',
  apply: 'Sending your application…',
  upload: 'Uploading photos…',
}

/**
 * RunningPuppyLoader — Signature Petnook V5.2 red loading experience.
 * Supports context-specific `phase` copy, respects user & OS reduced-motion preferences,
 * and never displays fake numerical progress or artificial delays.
 *
 * Asset classification: STATIC RENDERED IMAGE (`loader-running-puppy.jpg`) with CSS stride
 * and paw-print trail pending rigged GLB / transparent WebM running-cycle asset.
 */
export function RunningPuppyLoader({
  phase = 'search',
  message = '',
  fullScreen = false,
  compact = false,
}) {
  const { reducedMotion } = useMotionPreference()
  const label = message || PHASE_COPY[phase] || PHASE_COPY.search

  return (
    <div
      className={`mp-loader ${fullScreen ? 'mp-loader--fullscreen' : ''} ${compact ? 'mp-loader--compact' : ''}`.trim()}
      role="status"
      aria-live="polite"
      aria-label={label}
      data-motion={reducedMotion ? 'reduced' : 'active'}
    >
      {!compact && (
        <div className="mp-loader__brand">
          <Logo size={fullScreen ? 'lg' : 'md'} tone="on-red" />
        </div>
      )}

      <div className="mp-loader__stage" aria-hidden="true">
        {!reducedMotion && (
          <div className="mp-loader__paws">
            <PawMark size={16} color="rgba(255,255,255,0.68)" className="mp-loader__paw mp-loader__paw--1" />
            <PawMark size={14} color="rgba(255,255,255,0.52)" className="mp-loader__paw mp-loader__paw--2" />
            <PawMark size={12} color="rgba(255,255,255,0.36)" className="mp-loader__paw mp-loader__paw--3" />
          </div>
        )}
        <img
          src="/assets/v5/loader-running-puppy.jpg"
          alt=""
          className="mp-loader__puppy"
          style={reducedMotion ? { animation: 'none' } : undefined}
          decoding="async"
        />
      </div>

      <p className="mp-loader__text">{label}</p>
    </div>
  )
}
