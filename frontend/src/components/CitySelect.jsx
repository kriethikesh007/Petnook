import { useEffect, useMemo, useRef, useState } from 'react'
import './LocationSelector.css'

const MAX_RENDERED_CITIES = 120

/**
 * Searchable City selector backed by lazy-loaded per-country GeoNames data.
 * Caps rendered DOM items to 120 for buttery performance even in states with 1,500+ cities.
 * Provides an explicit "City not listed" fallback only when a user genuinely needs manual entry.
 */
export function CitySelect({
  id = 'city-select',
  name = '',
  cities = [],
  value = '',
  onChange,
  label = 'City',
  placeholder = 'Select city…',
  allowAll = false,
  allLabel = 'All cities',
  allowCustomFallback = true,
  required = false,
  disabled = false,
  loading = false,
  error = '',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [manualMode, setManualMode] = useState(false)
  const [restoreFocusCount, setRestoreFocusCount] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)
  const manualInputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (restoreFocusCount > 0 && !manualMode) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [restoreFocusCount, manualMode])

  useEffect(() => {
    if (manualMode) {
      manualInputRef.current?.focus({ preventScroll: true })
    }
  }, [manualMode])

  useEffect(() => {
    if (!open) return
    searchInputRef.current?.focus({ preventScroll: true })
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setOpen(false)
        setRestoreFocusCount((n) => n + 1)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open])

  const { matchedList, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return {
        matchedList: cities.slice(0, MAX_RENDERED_CITIES),
        totalMatches: cities.length,
      }
    }
    const prefix = []
    const contains = []
    for (let i = 0; i < cities.length; i += 1) {
      const city = cities[i]
      const lower = city.toLowerCase()
      if (lower.startsWith(q)) {
        prefix.push(city)
      } else if (lower.includes(q)) {
        contains.push(city)
      }
    }
    const combined = [...prefix, ...contains]
    return {
      matchedList: combined.slice(0, MAX_RENDERED_CITIES),
      totalMatches: combined.length,
    }
  }, [cities, query])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const closeAndRestore = () => {
    setOpen(false)
    setQuery('')
    setRestoreFocusCount((n) => n + 1)
  }

  const handleSelectCity = (cityName) => {
    setManualMode(false)
    onChange?.(cityName)
    closeAndRestore()
  }

  const enterManualMode = () => {
    const seed = query.trim()
    setOpen(false)
    setQuery('')
    setManualMode(true)
    if (seed) onChange?.(seed)
  }

  const isDisabled = disabled || loading

  if (manualMode && allowCustomFallback) {
    return (
      <div className="pn-combo">
        {label && (
          <label htmlFor={id} className="pn-combo__label">
            {label}
            {required && <span className="pn-combo__req" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="pn-loc__manual-box">
          <div className="pn-loc__manual-header">
            <span>Custom city entry</span>
            {cities.length > 0 && (
              <button
                type="button"
                className="pn-loc__link-btn"
                onClick={() => {
                  setManualMode(false)
                  setRestoreFocusCount((n) => n + 1)
                }}
              >
                Choose from list
              </button>
            )}
          </div>
          <input
            ref={manualInputRef}
            id={id}
            name={name || undefined}
            type="text"
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            placeholder="Enter your city name"
            maxLength={120}
            required={required}
          />
        </div>
        {error && <span className="field-error" role="alert">{error}</span>}
      </div>
    )
  }

  return (
    <div ref={containerRef} className="pn-combo">
      {label && (
        <label htmlFor={id} className="pn-combo__label">
          {label}
          {required && <span className="pn-combo__req" aria-hidden="true">*</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={value || ''} />}

      <div className="pn-combo__trigger-wrap">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={`pn-combo__trigger ${open ? 'is-open' : ''} ${!value ? 'is-placeholder' : ''} ${value && !isDisabled ? 'has-clear' : ''}`}
          disabled={isDisabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={`${id}-listbox`}
          onClick={() => {
            setOpen((o) => {
              if (!o) setActiveIndex(0)
              return !o
            })
          }}
        >
          <span className="pn-combo__value">
            {loading
              ? 'Loading cities…'
              : value
                ? value
                : allowAll
                  ? allLabel
                  : placeholder}
          </span>
        </button>

        <span className="pn-combo__controls">
          {loading ? (
            <span className="pn-combo__spinner" aria-hidden="true" />
          ) : (
            <>
              {value && !isDisabled && (
                <button
                  type="button"
                  className="pn-combo__clear"
                  aria-label={`Clear ${label}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onChange?.('')
                    triggerRef.current?.focus({ preventScroll: true })
                  }}
                >
                  ×
                </button>
              )}
              <span aria-hidden="true" className={`pn-combo__chevron ${open ? 'is-open' : ''}`}>
                ▾
              </span>
            </>
          )}
        </span>
      </div>

      {open && (
        <>
          <div className="pn-combo__backdrop" onClick={closeAndRestore} aria-hidden="true" />
          <div
            id={`${id}-listbox`}
            role="listbox"
            aria-label={label}
            className="pn-combo__panel"
          >
            <div className="pn-combo__sheet-header">
              <span className="pn-combo__sheet-title">{label}</span>
              <button
                type="button"
                className="pn-combo__sheet-close"
                aria-label="Close city selector"
                onClick={closeAndRestore}
              >
                ×
              </button>
            </div>
            <input
              ref={searchInputRef}
              type="text"
              className="pn-combo__search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && matchedList.length > 0) {
                  e.preventDefault()
                  setActiveIndex((idx) => (idx + 1) % matchedList.length)
                } else if (e.key === 'ArrowUp' && matchedList.length > 0) {
                  e.preventDefault()
                  setActiveIndex((idx) => (idx - 1 + matchedList.length) % matchedList.length)
                } else if (e.key === 'Enter' && matchedList[activeIndex]) {
                  e.preventDefault()
                  handleSelectCity(matchedList[activeIndex])
                }
              }}
              placeholder="Search city…"
              aria-label="Search city"
            />
            <div ref={listRef} className="pn-combo__list">
              {allowAll && !query.trim() && (
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  className={`pn-combo__option ${!value ? 'is-selected' : ''}`}
                  onClick={() => handleSelectCity('')}
                >
                  <span className="pn-combo__option-main">
                    <span className="pn-combo__option-name">{allLabel}</span>
                  </span>
                </button>
              )}

              {matchedList.length === 0 ? (
                <p className="pn-combo__empty">
                  {cities.length === 0
                    ? 'No city list available for this region.'
                    : 'No matching cities found.'}
                </p>
              ) : (
                matchedList.map((city, idx) => {
                  const isSelected = Boolean(value && city.toLowerCase() === value.toLowerCase())
                  const isActive = idx === activeIndex
                  return (
                    <button
                      key={city}
                      data-idx={idx}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`pn-combo__option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectCity(city)}
                    >
                      <span className="pn-combo__option-main">
                        <span className="pn-combo__option-name">{city}</span>
                      </span>
                    </button>
                  )
                })
              )}

              {totalMatches > MAX_RENDERED_CITIES && (
                <p className="pn-combo__hint-count">
                  Showing {MAX_RENDERED_CITIES} of {totalMatches} cities — keep typing to narrow results.
                </p>
              )}

              {allowCustomFallback && (
                <button
                  type="button"
                  className="pn-combo__option pn-combo__option--fallback"
                  onClick={enterManualMode}
                >
                  <span className="pn-combo__option-main">
                    <span className="pn-combo__option-name">
                      City not listed? Enter manually
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  )
}
