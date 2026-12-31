import { useEffect, useMemo, useRef, useState } from 'react'
import { getCountryOptions } from '../utils/international'

/**
 * Searchable international country selector backed by ISO 3166-1 alpha-2 codes.
 * Displays human-readable country names while preserving standard 2-letter codes.
 * Never infers country from city, timezone, or browser locale.
 */
export function CountrySelect({
  id = 'country-select',
  name = '',
  value = '',
  onChange,
  label = 'Country',
  allowAll = true,
  allLabel = 'All countries',
  disabled = false,
}) {
  const countries = useMemo(() => getCountryOptions(), [])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [restoreFocusCount, setRestoreFocusCount] = useState(0)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)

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
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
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
        (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q),
      )
      // Never leave "All countries" highlighted as default when meaningful matches exist
      if (matched.length > 0) return matched
      return allowAll ? [{ code: '', name: allLabel }] : []
    }
    const base = allowAll ? [{ code: '', name: allLabel }] : []
    return [...base, ...countries.slice(0, 80)]
  }, [countries, query, allowAll, allLabel])

  return (
    <div ref={containerRef} className="field" style={{ position: 'relative' }}>
      {label && <label htmlFor={id}>{label}</label>}
      {name && <input type="hidden" name={name} value={upperValue} />}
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
          borderRadius: '12px',
          borderColor: 'var(--mp-border-strong, #CCCCCC)',
          background: '#FFFFFF',
          color: selected ? 'var(--mp-black, #0B0B0B)' : 'var(--mp-text-secondary, #626262)',
          textAlign: 'left',
          fontWeight: selected ? 600 : 400,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? `${selected.name} (${selected.code})` : allowAll ? allLabel : 'Select country…'}
        </span>
        <span aria-hidden="true" style={{ fontSize: '0.75rem', opacity: 0.7 }}>
          ▾
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select country"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 60,
            background: '#FFFFFF',
            border: '1px solid var(--mp-border-strong, #CCCCCC)',
            borderRadius: '14px',
            boxShadow: '0 14px 32px rgba(11, 11, 11, 0.16)',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '260px',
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
                setOpen(false)
                setRestoreFocusCount((n) => n + 1)
              } else if (e.key === 'ArrowDown' && filtered.length > 0) {
                e.preventDefault()
                setActiveIndex((idx) => (idx + 1) % filtered.length)
              } else if (e.key === 'ArrowUp' && filtered.length > 0) {
                e.preventDefault()
                setActiveIndex((idx) => (idx - 1 + filtered.length) % filtered.length)
              } else if (e.key === 'Enter' && filtered[activeIndex]) {
                e.preventDefault()
                onChange?.(filtered[activeIndex].code)
                setQuery('')
                setOpen(false)
                setRestoreFocusCount((n) => n + 1)
              }
            }}
            placeholder="Search country name or code…"
            aria-label="Search country name or code"
            style={{
              padding: '8px 10px',
              fontSize: '0.86rem',
              marginBottom: '6px',
              borderRadius: '10px',
              border: '1px solid var(--pn-rule)',
            }}
          />
          <div style={{ overflowY: 'auto', maxHeight: '195px' }}>
            {filtered.length === 0 ? (
              <p style={{ padding: '8px', fontSize: '0.84rem', color: 'var(--pn-ink-muted)' }}>
                No matching countries
              </p>
            ) : (
              filtered.map((c, idx) => (
                <button
                  key={c.code || 'ALL'}
                  type="button"
                  role="option"
                  aria-selected={c.code === upperValue}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onChange?.(c.code)
                    setQuery('')
                    setOpen(false)
                    setRestoreFocusCount((n) => n + 1)
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    border: 0,
                    borderRadius: '8px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '0.88rem',
                    background:
                      c.code === upperValue || idx === activeIndex
                        ? 'var(--mp-red-subtle, #FFF0F1)'
                        : 'transparent',
                    color: c.code === upperValue ? 'var(--mp-red, #D0101A)' : 'var(--mp-black, #0B0B0B)',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.name}
                  </span>
                  {c.code && (
                    <span style={{ color: 'var(--pn-ink-muted)', flexShrink: 0, fontSize: '0.8rem' }}>
                      {c.code}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
