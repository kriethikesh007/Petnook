import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CheckIcon, ChevronDownIcon } from './Icons'
import './OrigamiSelect.css'

/**
 * OrigamiSelect — bespoke tactile paper dropdown matching Petnook's Origami Collection.
 *
 * Supports both controlled (`value` + `onChange`) and uncontrolled (`defaultValue` + `name` for FormData).
 * `onChange` receives `(value, option)` cleanly.
 */
export default function OrigamiSelect({
  options = [],
  value,
  defaultValue,
  onChange,
  placeholder = 'Select…',
  variant = 'field', // 'field' | 'pill' | 'toolbar' | 'ghost'
  align = 'start', // 'start' | 'end'
  icon = null,
  menuHeader = '',
  id,
  name,
  className = '',
  ariaLabel,
  ariaLabelledBy,
  disabled = false,
  defaultFilterValue, // When set and variant is 'pill'/'toolbar', highlights trigger as filtered when value !== defaultFilterValue
  minMenuWidth = 188,
}) {
  const generatedId = useId()
  const triggerId = id || `osel-trigger-${generatedId}`
  const listboxId = `osel-listbox-${generatedId}`

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(
    defaultValue !== undefined ? defaultValue : (options[0]?.value ?? '')
  )
  const currentValue = isControlled ? value : internalValue

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [menuStyle, setMenuStyle] = useState({})
  const [openAbove, setOpenAbove] = useState(false)

  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const typeaheadRef = useRef({ query: '', timer: null })

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  )

  const selectedIndex = useMemo(
    () => normalizedOptions.findIndex((o) => String(o.value) === String(currentValue)),
    [normalizedOptions, currentValue]
  )
  const selectedOption = selectedIndex >= 0 ? normalizedOptions[selectedIndex] : null

  const isFiltered =
    defaultFilterValue !== undefined &&
    String(currentValue) !== String(defaultFilterValue)

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (!trigger) return

    const rect = trigger.getBoundingClientRect()
    const viewportW = window.innerWidth
    const viewportH = window.innerHeight
    const pad = 12
    const gap = 8

    const desiredWidth = Math.min(
      Math.max(rect.width, variant === 'field' ? rect.width : minMenuWidth),
      viewportW - pad * 2
    )

    let left = align === 'end' ? rect.right - desiredWidth : rect.left
    if (left + desiredWidth > viewportW - pad) {
      left = viewportW - pad - desiredWidth
    }
    if (left < pad) left = pad

    const spaceBelow = viewportH - rect.bottom - gap - pad
    const spaceAbove = rect.top - gap - pad
    const estimatedHeight = Math.min(
      normalizedOptions.length * 42 + (menuHeader ? 34 : 0) + 16,
      320
    )

    const shouldOpenAbove = spaceBelow < Math.min(estimatedHeight, 220) && spaceAbove > spaceBelow
    setOpenAbove(shouldOpenAbove)

    if (shouldOpenAbove) {
      setMenuStyle({
        left: `${Math.round(left)}px`,
        bottom: `${Math.round(viewportH - rect.top + gap)}px`,
        width: `${Math.round(desiredWidth)}px`,
      })
    } else {
      setMenuStyle({
        left: `${Math.round(left)}px`,
        top: `${Math.round(rect.bottom + gap)}px`,
        width: `${Math.round(desiredWidth)}px`,
      })
    }
  }, [align, menuHeader, minMenuWidth, normalizedOptions.length, variant])

  const openMenu = useCallback(() => {
    if (disabled) return
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }, [disabled, selectedIndex])

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false)
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus())
    }
  }, [])

  const selectOption = useCallback(
    (opt) => {
      if (!opt || opt.disabled) return
      if (!isControlled) {
        setInternalValue(opt.value)
      }
      onChange?.(opt.value, opt)
      closeMenu(true)
    },
    [closeMenu, isControlled, onChange]
  )

  useLayoutEffect(() => {
    if (!open) return
    updatePosition()
  }, [open, updatePosition])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (e) => {
      if (
        rootRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return
      }
      closeMenu(false)
    }

    const handleResizeOrScroll = (e) => {
      if (e?.type === 'scroll' && menuRef.current?.contains(e.target)) {
        return
      }
      updatePosition()
    }

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        closeMenu(true)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('resize', handleResizeOrScroll)
    window.addEventListener('scroll', handleResizeOrScroll, true)
    document.addEventListener('keydown', handleKey, true)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('resize', handleResizeOrScroll)
      window.removeEventListener('scroll', handleResizeOrScroll, true)
      document.removeEventListener('keydown', handleKey, true)
    }
  }, [closeMenu, open, updatePosition])

  // Keep active option visible inside scrollable list
  useEffect(() => {
    if (!open) return
    const activeEl = menuRef.current?.querySelector(`[data-option-index="${activeIndex}"]`)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  // Clean up typeahead timer
  useEffect(() => {
    const typeahead = typeaheadRef.current
    return () => {
      if (typeahead.timer) clearTimeout(typeahead.timer)
    }
  }, [])

  const findNextEnabled = (start, step) => {
    const len = normalizedOptions.length
    if (!len) return 0
    for (let i = 0; i < len; i += 1) {
      const idx = (start + i * step + len) % len
      if (!normalizedOptions[idx]?.disabled) return idx
    }
    return 0
  }

  const handleKeyDown = (e) => {
    if (disabled) return

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        openMenu()
      }
      return
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActiveIndex((prev) => findNextEnabled(prev + 1, 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActiveIndex((prev) => findNextEnabled(prev - 1, -1))
        break
      case 'Home':
        e.preventDefault()
        setActiveIndex(findNextEnabled(0, 1))
        break
      case 'End':
        e.preventDefault()
        setActiveIndex(findNextEnabled(normalizedOptions.length - 1, -1))
        break
      case 'Enter':
      case ' ':
        e.preventDefault()
        selectOption(normalizedOptions[activeIndex])
        break
      case 'Tab':
        closeMenu(false)
        break
      default:
        if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
          const nextQuery = `${typeaheadRef.current.query}${e.key.toLowerCase()}`
          typeaheadRef.current.query = nextQuery
          if (typeaheadRef.current.timer) clearTimeout(typeaheadRef.current.timer)
          typeaheadRef.current.timer = setTimeout(() => {
            typeaheadRef.current.query = ''
          }, 550)

          const matchIdx = normalizedOptions.findIndex(
            (opt) =>
              !opt.disabled &&
              String(opt.label).toLowerCase().startsWith(nextQuery)
          )
          if (matchIdx >= 0) {
            setActiveIndex(matchIdx)
          }
        }
        break
    }
  }

  const activeDescendantId =
    open && normalizedOptions[activeIndex]
      ? `${listboxId}-opt-${activeIndex}`
      : undefined

  return (
    <div
      ref={rootRef}
      className={[
        'osel',
        `osel--${variant}`,
        open ? 'is-open' : '',
        isFiltered ? 'is-filtered' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {name && <input type="hidden" name={name} value={currentValue ?? ''} />}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className="osel__trigger"
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="osel__trigger-main">
          {icon && (
            <span className="osel__icon" aria-hidden="true">
              {icon}
            </span>
          )}
          <span
            className={`osel__value ${!selectedOption ? 'osel__placeholder' : ''}`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {isFiltered && variant === 'toolbar' && (
            <span className="osel__active-dot" aria-hidden="true" />
          )}
        </span>
        <span className="osel__chevron" aria-hidden="true">
          <ChevronDownIcon size={variant === 'field' ? 15 : 13} />
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className={[
              'osel__menu',
              align === 'end' ? 'is-align-end' : '',
              openAbove ? 'is-above' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={menuStyle}
          >
            {menuHeader && (
              <div className="osel__menu-header" aria-hidden="true">
                {menuHeader}
              </div>
            )}
            <div
              id={listboxId}
              className="osel__list"
              role="listbox"
              aria-labelledby={ariaLabel ? undefined : triggerId}
              aria-label={ariaLabel}
            >
              {normalizedOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(currentValue)
                const isActive = idx === activeIndex
                return (
                  <button
                    key={String(opt.value)}
                    id={`${listboxId}-opt-${idx}`}
                    data-option-index={idx}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    className={[
                      'osel__option',
                      isSelected ? 'is-selected' : '',
                      isActive ? 'is-active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onMouseEnter={() => !opt.disabled && setActiveIndex(idx)}
                    onClick={() => selectOption(opt)}
                  >
                    <span className="osel__option-main">
                      {opt.dotColor && (
                        <span
                          className="osel__option-dot"
                          style={{ backgroundColor: opt.dotColor }}
                          aria-hidden="true"
                        />
                      )}
                      {opt.icon && (
                        <span className="osel__option-icon" aria-hidden="true">
                          {opt.icon}
                        </span>
                      )}
                      <span className="osel__option-copy">
                        <span className="osel__option-label">{opt.label}</span>
                        {opt.hint && (
                          <span className="osel__option-hint">{opt.hint}</span>
                        )}
                      </span>
                    </span>
                    {isSelected && (
                      <span className="osel__check" aria-hidden="true">
                        <CheckIcon size={12} />
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
