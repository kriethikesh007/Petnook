import { useEffect, useMemo, useRef, useState } from 'react'
import { getCountryOptions } from '../utils/international'
import './LocationSelector.css'

/**
 * Searchable international country selector backed by ISO 3166-1 alpha-2 codes.
 * Features country flags, keyboard navigation, Escape-to-close, clear control,
 * focus restoration, and mobile-friendly bottom sheet layout.
 */
export function CountrySelect({
  id = 'country-select',
  name = '',
  value = '',
  onChange,
  label = 'Country',
  allowAll = true,
  allLabel = 'All countries',
  placeholder = 'Select country…',
  required = false,
  disabled = false,
  error = '',
}) {
  const countries = useMemo(() => getCountryOptions(), [])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [restoreFocusCount, setRestoreFocusCount] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (restoreFocusCount > 0) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [restoreFocusCount])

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

  const upperValue = String(value || '').trim().toUpperCase()
  const selected = useMemo(
    () => countries.find((c) => c.code === upperValue) || null,
    [countries, upperValue],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q) {
      const matched = countries.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.callingCode.includes(q),
      )
      if (matched.length > 0) return matched
      return []
    }
    const base = allowAll ? [{ code: '', name: allLabel, flag: '🌐', callingCode: '' }] : []
    return [...base, ...countries]
  }, [countries, query, allowAll, allLabel])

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

  const handleSelect = (code) => {
    onChange?.(code)
    closeAndRestore()
  }

  return (
    <div ref={containerRef} className="pn-combo">
      {label && (
        <label htmlFor={id} className="pn-combo__label">
          {label}
          {required && <span className="pn-combo__req" aria-hidden="true">*</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={upperValue} />}

      <div className="pn-combo__trigger-wrap">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={`pn-combo__trigger ${open ? 'is-open' : ''} ${!selected ? 'is-placeholder' : ''} ${selected && !disabled ? 'has-clear' : ''}`}
          disabled={disabled}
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
          {selected?.flag && (
            <span className="pn-combo__flag" aria-hidden="true">
              {selected.flag}
            </span>
          )}
          <span className="pn-combo__value">
            {selected ? selected.name : allowAll ? allLabel : placeholder}
          </span>
          {selected && (
            <span className="pn-combo__code">{selected.code}</span>
          )}
        </button>

        <span className="pn-combo__controls">
          {selected && !disabled && (
            <button
              type="button"
              className="pn-combo__clear"
              aria-label={`Clear ${label || 'country'}`}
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
        </span>
      </div>

      {open && (
        <>
          <div className="pn-combo__backdrop" onClick={closeAndRestore} aria-hidden="true" />
          <div
            id={`${id}-listbox`}
            role="listbox"
            aria-label={label || 'Select country'}
            className="pn-combo__panel"
          >
            <div className="pn-combo__sheet-header">
              <span className="pn-combo__sheet-title">{label || 'Select country'}</span>
              <button
                type="button"
                className="pn-combo__sheet-close"
                aria-label="Close country selector"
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
                if (e.key === 'ArrowDown' && filtered.length > 0) {
                  e.preventDefault()
                  setActiveIndex((idx) => (idx + 1) % filtered.length)
                } else if (e.key === 'ArrowUp' && filtered.length > 0) {
                  e.preventDefault()
                  setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length)
                } else if (e.key === 'Enter' && filtered[activeIndex]) {
                  e.preventDefault()
                  handleSelect(filtered[activeIndex].code)
                }
              }}
              placeholder="Search country name or code…"
              aria-label="Search country name or code"
            />
            <div ref={listRef} className="pn-combo__list">
              {filtered.length === 0 ? (
                <p className="pn-combo__empty">No matching countries found.</p>
              ) : (
                filtered.map((c, idx) => {
                  const isSelected = c.code === upperValue
                  const isActive = idx === activeIndex
                  return (
                    <button
                      key={c.code || 'ALL'}
                      data-idx={idx}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`pn-combo__option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(c.code)}
                    >
                      <span className="pn-combo__option-main">
                        {c.flag && (
                          <span className="pn-combo__flag" aria-hidden="true">
                            {c.flag}
                          </span>
                        )}
                        <span className="pn-combo__option-name">{c.name}</span>
                      </span>
                      {c.code && (
                        <span className="pn-combo__option-meta">{c.code}</span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </>
      )}

      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  )
}
