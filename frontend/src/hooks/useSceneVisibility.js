import { useEffect, useState } from 'react'

/**
 * Suspends animation / WebGL rendering when the element is scrolled off-screen
 * OR when the browser tab becomes hidden via `document.visibilitychange`.
 */
export function useSceneVisibility(ref) {
  const [inView, setInView] = useState(true)
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden',
  )

  useEffect(() => {
    const onVisChange = () => {
      setPageVisible(document.visibilityState !== 'hidden')
    }
    document.addEventListener('visibilitychange', onVisChange)
    return () => document.removeEventListener('visibilitychange', onVisChange)
  }, [])

  useEffect(() => {
    const el = ref?.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setInView(entry.isIntersecting))
      },
      { threshold: 0.04 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [ref])

  return {
    inView,
    pageVisible,
    isActive: inView && pageVisible,
  }
}
