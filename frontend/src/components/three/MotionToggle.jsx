import { useMotionPreference } from '../../hooks/useMotionPreference'

/**
 * Accessible user-controlled motion toggle persisted in localStorage.
 */
export function MotionToggle({ tone = 'dark', className = '' }) {
  const { reducedMotion, toggleMotion } = useMotionPreference()
  const isLightText = tone === 'light' || tone === 'on-dark'

  return (
    <button
      type="button"
      onClick={toggleMotion}
      aria-pressed={reducedMotion}
      aria-label={reducedMotion ? 'Enable 3D motion and animations' : 'Reduce motion and pause 3D animation'}
      className={`mp-motion-toggle ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 14px',
        borderRadius: '999px',
        border: `1px solid ${isLightText ? 'rgba(255,255,255,0.24)' : 'var(--mp-border)'}`,
        background: isLightText ? 'rgba(255,255,255,0.08)' : 'var(--mp-grey)',
        color: isLightText ? '#FFFFFF' : 'var(--mp-black)',
        fontSize: '0.84rem',
        fontWeight: 600,
        cursor: 'pointer',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: reducedMotion ? '#8A8A8A' : '#E31320',
          flexShrink: 0,
        }}
      />
      <span>{reducedMotion ? 'Motion: Reduced' : 'Motion: On'}</span>
    </button>
  )
}
