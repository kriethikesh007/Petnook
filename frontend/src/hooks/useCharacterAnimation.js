import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Canonical Petnook V5.2 character animation states.
 */
export const CHARACTER_STATES = Object.freeze({
  IDLE: 'IDLE',
  ATTENTIVE: 'ATTENTIVE',
  LOOK_LEFT: 'LOOK_LEFT',
  LOOK_RIGHT: 'LOOK_RIGHT',
  LOOK_UP: 'LOOK_UP',
  LOOK_DOWN: 'LOOK_DOWN',
  PLAYFUL: 'PLAYFUL',
  SEARCH_FOCUS: 'SEARCH_FOCUS',
  SEARCH_SUBMITTED: 'SEARCH_SUBMITTED',
  SUCCESS: 'SUCCESS',
  RESTING: 'RESTING',
})

/**
 * Smooth finite state machine for hero character reactions.
 * Supports transient reactions that automatically return to a resting base state
 * (e.g. IDLE or SEARCH_FOCUS) without snapping or conflicting state overwrites.
 */
export function useCharacterAnimation(initialState = CHARACTER_STATES.IDLE) {
  const [state, setState] = useState(initialState)
  const baseStateRef = useRef(initialState)
  const timerRef = useRef(null)

  const clearPending = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const setBaseState = useCallback(
    (next) => {
      clearPending()
      baseStateRef.current = next
      setState(next)
    },
    [clearPending],
  )

  const triggerReaction = useCallback(
    (reactionState, durationMs = 900) => {
      clearPending()
      setState(reactionState)
      timerRef.current = setTimeout(() => {
        setState(baseStateRef.current)
        timerRef.current = null
      }, durationMs)
    },
    [clearPending],
  )

  useEffect(() => clearPending, [clearPending])

  return {
    animationState: state,
    setBaseState,
    triggerReaction,
  }
}
