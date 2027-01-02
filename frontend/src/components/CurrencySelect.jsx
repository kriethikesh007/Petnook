import { useEffect, useMemo, useRef, useState } from 'react'
import { getCurrenciesForCountry, getCurrencyOptions } from '../utils/international'
import './LocationSelector.css'

/**
 * Searchable ISO 4217 currency selector for marketplace SALE listings and filters.
 * Displays currency code, symbol, and full name.
 * Highlights country-suggested currencies when `suggestedCountryCode` is provided.
 */
export function CurrencySelect({
  id = 'pet-currency',
  value = '',
  onChange,
  label = 'Currency (ISO 4217)',
  required = true,
  disabled = false,
  error = '',
  suggestedCountryCode = '',
}) {
  const currencies = useMemo(() => getCurrencyOptions(), [])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [restoreFocusCount, setRestoreFocusCount] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)
  const listRef = useRef(null)

  const suggestedCodes = useMemo(
    () => getCurrenciesForCountry(suggestedCountryCode),
    [suggestedCountryCode],
  )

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

  const selected = useMemo(
    () => currencies.find((c) => c.code === String(value || '').toUpperCase()) || null,
    [currencies, value],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q) {
      return currencies.filter(
        (c) =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.symbol && c.symbol.toLowerCase().includes(q)),
      )
    }
    if (suggestedCodes.length > 0) {
      const top = suggestedCodes
        .map((code) => currencies.find((c) => c.code === code))
        .filter(Boolean)
      const rest = currencies.filter((c) => !suggestedCodes.includes(c.code))
      return [...top, ...rest]
    }
    return currencies
  }, [currencies, query, suggestedCodes])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const closeAndRestoreFocus = () => {
    setOpen(false)
    setQuery('')
    setRestoreFocusCount((n) => n + 1)
  }

  const selectCurrency = (code) => {
    onChange?.(code)
    closeAndRestoreFocus()
  }

  return (
    <div ref={containerRef} className="pn-combo">
      {label && (
        <label htmlFor={id} className="pn-combo__label">
          {label}
          {required && <span className="pn-combo__req" aria-hidden="true">*</span>}
        </label>
      )}

      <div className="pn-combo__trigger-wrap">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={`pn-combo__trigger ${open ? 'is-open' : ''} ${!selected ? 'is-placeholder' : ''}`}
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
          {selected ? (
            <>
              <span className="pn-combo__value">
                <strong>{selected.code}</strong> — {selected.name}
              </span>
              <span className="pn-combo__code">{selected.symbol}</span>
            </>
          ) : (
            <span className="pn-combo__value">Select currency…</span>
          )}
        </button>

        <span className="pn-combo__controls">
          <span aria-hidden="true" className={`pn-combo__chevron ${open ? 'is-open' : ''}`}>
            ▾
          </span>
        </span>
      </div>

      {open && (
        <>
          <div className="pn-combo__backdrop" onClick={closeAndRestoreFocus} aria-hidden="true" />
          <div
            id={`${id}-listbox`}
            role="listbox"
            aria-label="Select currency"
            className="pn-combo__panel"
          >
            <div className="pn-combo__sheet-header">
              <span className="pn-combo__sheet-title">Select currency</span>
              <button
                type="button"
                className="pn-combo__sheet-close"
                aria-label="Close currency selector"
                onClick={closeAndRestoreFocus}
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
                  selectCurrency(filtered[activeIndex].code)
                }
              }}
              placeholder="Search USD, EUR, GBP, INR, JPY…"
              aria-label="Search currency code or name"
            />
            <div ref={listRef} className="pn-combo__list">
              {filtered.length === 0 ? (
                <p className="pn-combo__empty">No matching currencies found.</p>
              ) : (
                filtered.map((c, idx) => {
                  const isSelected = c.code === selected?.code
                  const isActive = idx === activeIndex
                  const isSuggested = suggestedCodes.includes(c.code)
                  return (
                    <button
                      key={c.code}
                      data-idx={idx}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`pn-combo__option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectCurrency(c.code)}
                    >
                      <span className="pn-combo__option-main">
                        <strong style={{ flexShrink: 0 }}>{c.code}</strong>
                        <span className="pn-combo__option-name" style={{ color: 'var(--mp-text-secondary, #6b6b6b)' }}>
                          {c.name}
                        </span>
                      </span>
                      <span className="pn-combo__option-meta">
                        {isSuggested ? `${c.symbol} · Suggested` : c.symbol}
                      </span>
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
