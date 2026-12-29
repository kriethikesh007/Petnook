import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Reusable accessible focus trap for modals and slide-over drawers.
 * - Captures the triggering element and restores focus on close.
 * - Pauses cleanly when a nested dialog/lightbox sets `active = false`.
 * - Traps Tab / Shift+Tab inside the container and handles Escape.
 */
export function useFocusTrap({ active = true, onEscape, lockScroll = true } = {}) {
  const containerRef = useRef(null)
  const triggerRef = useRef(null)

  useEffect(() => {
    if (!active) return

    triggerRef.current = document.activeElement
    const container = containerRef.current
    const prevOverflow = lockScroll ? document.body.style.overflow : ''
    if (lockScroll) {
      document.body.style.overflow = 'hidden'
    }

    const rafId = requestAnimationFrame(() => {
      if (!container) return
      const focusables = container.querySelectorAll(FOCUSABLE_SELECTOR)
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        container.focus()
      }
    })

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (onEscape) {
          e.stopPropagation()
          onEscape()
        }
        return
      }
      if (e.key !== 'Tab' || !container) return

      const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (focusables.length === 0) {
        e.preventDefault()
        return
      }

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const current = document.activeElement

      if (e.shiftKey) {
        if (!container.contains(current) || current === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (!container.contains(current) || current === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('keydown', onKeyDown, true)
      if (lockScroll) {
        document.body.style.overflow = prevOverflow
      }
      const prevEl = triggerRef.current
      if (prevEl && typeof prevEl.focus === 'function' && document.contains(prevEl)) {
        requestAnimationFrame(() => prevEl.focus())
      }
    }
  }, [active, onEscape, lockScroll])

  return containerRef
}
