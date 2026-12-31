import { useEffect, useMemo, useRef, useState } from 'react'
import { getCurrencyOptions } from '../utils/international'

/**
 * Searchable ISO 4217 currency selector for marketplace SALE listings.
 * Never infers or pre-selects a currency from city or country.
 */
export function CurrencySelect({
  id = 'pet-currency',
  value = '',
  onChange,
  disabled = false,
  error = '',
}) {
  const currencies = useMemo(() => getCurrencyOptions(), [])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    searchInputRef.current?.focus({ preventScroll: true })
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const selected = useMemo(
    () => currencies.find((c) => c.code === String(value || '').toUpperCase()) || null,
    [currencies, value],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return currencies.slice(0, 60)
    return currencies.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    )
  }, [currencies, query])

  const closeAndRestoreFocus = () => {
    setOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  const selectCurrency = (code) => {
    onChange(code)
    setQuery('')
    closeAndRestoreFocus()
  }

  return (
    <div ref={containerRef} className="field" style={{ position: 'relative' }}>
      <label htmlFor={id}>Currency (ISO 4217) *</label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="btn-secondary"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen((o) => {
            if (!o) setActiveIndex(0)
            return !o
          })
        }}
        style={{
          width: '100%',
          justifyContent: 'space-between',
          minHeight: '44px',
          padding: '10px 14px',
          textAlign: 'left',
          fontWeight: 500,
        }}
      >
        <span>
          {selected ? `${selected.code} — ${selected.name}` : 'Select currency…'}
        </span>
        <span aria-hidden="true" style={{ fontSize: '0.75rem', opacity: 0.7 }}>
          ▾
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select currency"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 40,
            background: '#FFFFFF',
            border: '1px solid var(--mp-border-strong, #CCCCCC)',
            borderRadius: '14px',
            boxShadow: '0 14px 32px rgba(11, 11, 11, 0.16)',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '280px',
          }}
        >
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                closeAndRestoreFocus()
              } else if (e.key === 'ArrowDown' && filtered.length > 0) {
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
            style={{
              padding: '8px 10px',
              fontSize: '0.86rem',
              marginBottom: '6px',
              borderRadius: '10px',
              border: '1px solid var(--pn-border, #e6ddd0)',
            }}
          />
          <div style={{ overflowY: 'auto', maxHeight: '210px' }}>
            {filtered.length === 0 ? (
              <p style={{ padding: '8px', fontSize: '0.84rem', color: 'var(--pn-ink-muted)' }}>
                No matching currencies
              </p>
            ) : (
              filtered.map((c, idx) => (
                <button
                  key={c.code}
                  type="button"
                  role="option"
                  aria-selected={c.code === selected?.code}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectCurrency(c.code)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '0.86rem',
                    background:
                      c.code === selected?.code || idx === activeIndex
                        ? 'var(--mp-red-subtle, #FFF0F1)'
                        : 'transparent',
                    color: c.code === selected?.code ? 'var(--mp-red, #D0101A)' : 'var(--mp-black, #0B0B0B)',
                    cursor: 'pointer',
                  }}
                >
                  <strong>{c.code}</strong>
                  <span
                    style={{
                      color: 'var(--pn-ink-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {c.name}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}
