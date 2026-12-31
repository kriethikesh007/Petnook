import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'petnook-motion-preference'
const CHANGE_EVENT = 'petnook:motion-preference-change'

function getSystemReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function getStoredPreference() {
  if (typeof window === 'undefined') return null
  try {
    const val = window.localStorage.getItem(STORAGE_KEY)
    if (val === 'reduced' || val === 'full') return val
    return null
  } catch {
    return null
  }
}

/**
 * Tracks user + OS motion preferences and persists manual overrides in localStorage.
 * Returns { reducedMotion, preference, setPreference, toggleMotion }.
 */
export function useMotionPreference() {
  const [systemReduced, setSystemReduced] = useState(getSystemReducedMotion)
  const [preference, setPreferenceState] = useState(() => getStoredPreference())

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (e) => setSystemReduced(e.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    const onCustom = (e) => {
      const next = e.detail
      setPreferenceState(next === 'reduced' || next === 'full' ? next : null)
    }
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setPreferenceState(getStoredPreference())
      }
    }
    window.addEventListener(CHANGE_EVENT, onCustom)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(CHANGE_EVENT, onCustom)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const setPreference = useCallback((next) => {
    try {
      if (next === 'reduced' || next === 'full') {
        window.localStorage.setItem(STORAGE_KEY, next)
      } else {
        window.localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Ignore storage quota/privacy mode failures
    }
    setPreferenceState(next)
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }))
  }, [])

  const reducedMotion = preference === 'reduced' ? true : preference === 'full' ? false : systemReduced

  const toggleMotion = useCallback(() => {
    setPreference(reducedMotion ? 'full' : 'reduced')
  }, [reducedMotion, setPreference])

  return {
    reducedMotion,
    systemReduced,
    preference,
    setPreference,
    toggleMotion,
  }
}
