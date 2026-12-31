import { useState } from 'react'
import { CharacterScene } from './CharacterScene'
import { CHARACTER_STATES } from '../../hooks/useCharacterAnimation'

const STATE_TRANSFORM = {
  [CHARACTER_STATES.IDLE]: 'translate3d(0, 0, 0) scale(1)',
  [CHARACTER_STATES.ATTENTIVE]: 'translate3d(-8px, -6px, 0) scale(1.03)',
  [CHARACTER_STATES.SEARCH_FOCUS]: 'translate3d(-12px, -4px, 0) scale(1.03)',
  [CHARACTER_STATES.SEARCH_SUBMITTED]: 'translate3d(-16px, -12px, 0) scale(1.05)',
  [CHARACTER_STATES.LOOK_RIGHT]: 'translate3d(-10px, -10px, 0) rotate(-2deg) scale(1.04)',
  [CHARACTER_STATES.LOOK_UP]: 'translate3d(-4px, -12px, 0) rotate(2deg) scale(1.03)',
  [CHARACTER_STATES.PLAYFUL]: 'translate3d(-10px, -14px, 0) rotate(-3deg) scale(1.05)',
}

/**
 * KittenCharacter — Orange tabby kitten hero character wrapper.
 * Automatically upgrades to REAL-TIME RIGGED 3D when a licensed `.glb` `modelUrl` is provided.
 * Uses an accessible native `<button>` control for pointer and keyboard activation.
 */
export function KittenCharacter({
  modelUrl = '',
  animationState = CHARACTER_STATES.IDLE,
  pointerOffset = { x: 0, y: 0 },
  reducedMotion = false,
  onTap = null,
  className = '',
}) {
  const [tapBurst, setTapBurst] = useState(false)

  const handleTap = () => {
    if (!reducedMotion) {
      setTapBurst(true)
      setTimeout(() => setTapBurst(false), 420)
    }
    onTap?.('kitten')
  }

  const stateTransform = reducedMotion
    ? 'translate3d(0, 0, 0)'
    : tapBurst
      ? 'translate3d(-12px, -16px, 0) rotate(-3deg) scale(1.05)'
      : STATE_TRANSFORM[animationState] || STATE_TRANSFORM[CHARACTER_STATES.IDLE]

  return (
    <button
      type="button"
      aria-label="Play with the Petnook kitten"
      className={`mp-hero-character mp-hero-character--kitten ${className}`.trim()}
      data-asset-type={modelUrl ? 'realtime-rigged-3d' : 'static-rendered-image'}
      data-state={animationState}
      onClick={handleTap}
      style={{
        width: '100%',
        height: '100%',
        border: 0,
        padding: 0,
        background: 'transparent',
        transform: stateTransform,
        transition: 'transform 360ms cubic-bezier(0.34, 1.36, 0.64, 1)',
        cursor: 'pointer',
        pointerEvents: 'auto',
      }}
    >
      <CharacterScene
        modelUrl={modelUrl}
        fallbackSrc="/assets/v5/hero-kitten.jpg"
        pointerOffset={reducedMotion ? { x: 0, y: 0 } : pointerOffset}
        depth={0.75}
        priority
        animationState={animationState}
        className="mp-hero__char-scene"
      />
    </button>
  )
}
