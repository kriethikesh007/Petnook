import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

// Module-level stack ensures only the topmost active modal/drawer handles keyboard events.
const trapStack = []
let scrollLockCount = 0
let savedBodyOverflow = ''

function lockBodyScroll() {
  if (scrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  scrollLockCount += 1
}

function unlockBodyScroll() {
  scrollLockCount = Math.max(0, scrollLockCount - 1)
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow
  }
}

function isFocusableAndVisible(el) {
  if (!el || typeof el.focus !== 'function' || !el.isConnected) return false
  return el.offsetParent !== null || el === document.activeElement
}

function safeFocus(el) {
  if (!el || typeof el.focus !== 'function' || !el.isConnected) return false
  try {
    el.focus({ preventScroll: true })
    return true
  } catch {
    el.focus()
    return true
  }
}

/**
 * Reusable accessible focus trap for modals, lightboxes, and slide-over drawers.
 *
 * Separates TWO distinct lifecycles so nested overlays work reliably:
 *  - `open` (mount/unmount lifecycle): captures triggering element ONCE on open,
 *    moves initial focus inside, and restores focus to that EXACT trigger on close.
 *  - `paused` (temporary yield to a child overlay): suspends keyboard trapping
 *    WITHOUT clearing the stored trigger ref or resetting focus on resume.
 */
export function useFocusTrap({
  open = true,
  active = true, // backwards-compatible alias for `!paused`
  paused = false,
  onEscape,
  lockScroll = true,
} = {}) {
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const onEscapeRef = useRef(onEscape)
  const isPaused = paused || !active
  const pausedRef = useRef(isPaused)
  const trapIdRef = useRef(Symbol('focus-trap'))

  useEffect(() => {
    onEscapeRef.current = onEscape
  }, [onEscape])

  useEffect(() => {
    pausedRef.current = isPaused
  }, [isPaused])

  // Lifecycle 1: Open / Close (captures trigger once, restores once on real close)
  useEffect(() => {
    if (!open) return

    const trapId = trapIdRef.current
    const prevActive = document.activeElement
    if (prevActive && prevActive !== document.body) {
      triggerRef.current = prevActive
    } else {
      triggerRef.current = null
    }

    trapStack.push(trapId)
    if (lockScroll) lockBodyScroll()

    const container = containerRef.current
    const rafId = requestAnimationFrame(() => {
      if (!container || pausedRef.current) return
      // Only move initial focus if focus is not already inside the container
      if (!container.contains(document.activeElement)) {
        const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
          isFocusableAndVisible,
        )
        if (focusables.length > 0) {
          safeFocus(focusables[0])
        } else {
          safeFocus(container)
        }
      }
    })

    const onKeyDown = (e) => {
      // Only the topmost trap on the stack handles Tab / Escape
      if (trapStack[trapStack.length - 1] !== trapId || pausedRef.current) return

      if (e.key === 'Escape') {
        // Yield to nested open dropdowns / listboxes (e.g. CurrencySelect or CountrySelect inside a modal)
        const targetEl = e.target instanceof Element ? e.target : document.activeElement
        if (
          targetEl &&
          (targetEl.closest('[role="listbox"]') ||
            targetEl.closest('[aria-haspopup="listbox"][aria-expanded="true"]'))
        ) {
          return
        }
        if (onEscapeRef.current) {
          e.preventDefault()
          e.stopPropagation()
          onEscapeRef.current()
        }
        return
      }

      if (e.key !== 'Tab' || !container) return

      const focusables = Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        isFocusableAndVisible,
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
          safeFocus(last)
        }
      } else if (!container.contains(current) || current === last) {
        e.preventDefault()
        safeFocus(first)
      }
    }

    document.addEventListener('keydown', onKeyDown, true)

    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('keydown', onKeyDown, true)

      const idx = trapStack.lastIndexOf(trapId)
      if (idx !== -1) trapStack.splice(idx, 1)

      if (lockScroll) unlockBodyScroll()

    const prevEl = triggerRef.current
    triggerRef.current = null
    if (prevEl && prevEl.isConnected) {
      safeFocus(prevEl)
    }
    }
  }, [open, lockScroll])

  return containerRef
}
