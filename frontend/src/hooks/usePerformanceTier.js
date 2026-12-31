import { useMemo } from 'react'

function checkWebGL() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
        canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true }) ||
        canvas.getContext('experimental-webgl'),
    )
  } catch {
    return false
  }
}

/**
 * Classifies client rendering capability into 'high' | 'medium' | 'low'.
 * Used for adaptive pixel ratio, shadow complexity, and WebGL vs fallback selection.
 */
export function usePerformanceTier(reducedMotion = false) {
  return useMemo(() => {
    if (typeof window === 'undefined' || reducedMotion) {
      return {
        tier: 'low',
        webglSupported: false,
        maxDpr: 1,
        enableShadows: false,
        enablePointerTracking: false,
      }
    }

    const webglSupported = checkWebGL()
    if (!webglSupported) {
      return {
        tier: 'low',
        webglSupported: false,
        maxDpr: 1,
        enableShadows: false,
        enablePointerTracking: false,
      }
    }

    const cores = Number(navigator.hardwareConcurrency || 4)
    const memory = Number(navigator.deviceMemory || 4)
    const saveData = Boolean(navigator.connection?.saveData)
    const coarsePointer = Boolean(window.matchMedia?.('(hover: none) and (pointer: coarse)').matches)

    if (saveData || cores <= 2 || memory <= 2) {
      return {
        tier: 'low',
        webglSupported,
        maxDpr: 1,
        enableShadows: false,
        enablePointerTracking: false,
      }
    }

    if (cores <= 4 || memory <= 4 || coarsePointer) {
      return {
        tier: 'medium',
        webglSupported,
        maxDpr: 1.5,
        enableShadows: false,
        enablePointerTracking: !coarsePointer,
      }
    }

    return {
      tier: 'high',
      webglSupported,
      maxDpr: Math.min(window.devicePixelRatio || 1, 2),
      enableShadows: true,
      enablePointerTracking: !coarsePointer,
    }
  }, [reducedMotion])
}
