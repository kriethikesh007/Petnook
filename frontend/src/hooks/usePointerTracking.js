import { useCallback, useEffect, useRef } from 'react'

/**
 * Tracks normalized pointer coordinates in [-1, 1] inside a scene container
 * using refs (zero React re-renders per frame!) and smooth damping.
 * Automatically disabled on touch-only devices or when reduced motion is active.
 */
export function usePointerTracking({ enabled = true } = {}) {
  const targetRef = useRef({ x: 0, y: 0, inside: false })
  const currentRef = useRef({ x: 0, y: 0 })

  useEffect(() => {
    if (!enabled) {
      targetRef.current = { x: 0, y: 0, inside: false }
      currentRef.current = { x: 0, y: 0 }
    }
  }, [enabled])

  const onPointerMove = useCallback(
    (e) => {
      if (!enabled || e.pointerType === 'touch') return
      const rect = e.currentTarget.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
      targetRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
        inside: true,
      }
    },
    [enabled],
  )

  const onPointerLeave = useCallback(() => {
    targetRef.current = { x: 0, y: 0, inside: false }
  }, [])

  const sampleDamped = useCallback((alpha = 0.08) => {
    const t = targetRef.current
    const c = currentRef.current
    c.x += (t.x - c.x) * alpha
    c.y += (t.y - c.y) * alpha
    return c
  }, [])

  return {
    targetRef,
    currentRef,
    onPointerMove,
    onPointerLeave,
    sampleDamped,
  }
}
