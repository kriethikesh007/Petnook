import { useEffect, useMemo, useRef, useState } from 'react'
import './LocationSelector.css'

/**
 * Searchable State / Province / Region / Emirate / Prefecture selector.
 * Disabled until a country is selected; supports keyboard nav, Escape-to-close,
 * loading state, clear control, and mobile bottom sheet.
 */
export function RegionSelect({
  id = 'region-select',
  name = '',
  regions = [],
  value = '',
  regionCode = '',
  onChange,
  label = 'State / Province / Region',
  placeholder = 'Select region…',
  allowAll = false,
  allLabel = 'All regions',
  disabled = false,
  loading = false,
  error = '',
}) {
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

  const selected = useMemo(() => {
    if (regionCode) {
      const byCode = regions.find((r) => r.code === regionCode)
      if (byCode) return byCode
    }
    if (value) {
      const lower = value.trim().toLowerCase()
      return regions.find((r) => r.name.toLowerCase() === lower) || { code: regionCode || '', name: value }
    }
    return null
  }, [regions, regionCode, value])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      const base = allowAll ? [{ code: '', name: allLabel }] : []
      return [...base, ...regions]
    }
    return regions.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        String(r.code || '').toLowerCase().includes(q),
    )
  }, [regions, query, allowAll, allLabel])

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

  const handleSelect = (region) => {
    if (!region || (!region.code && !region.name)) {
      onChange?.({ region: '', regionCode: '' })
    } else if (allowAll && !region.code && region.name === allLabel) {
      onChange?.({ region: '', regionCode: '' })
    } else {
      onChange?.({ region: region.name, regionCode: region.code || '' })
    }
    closeAndRestore()
  }

  const isDisabled = disabled || loading

  return (
    <div ref={containerRef} className="pn-combo">
      {label && (
        <label htmlFor={id} className="pn-combo__label">
          {label}
        </label>
      )}
      {name && <input type="hidden" name={name} value={selected?.name || ''} />}

      <div className="pn-combo__trigger-wrap">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className={`pn-combo__trigger ${open ? 'is-open' : ''} ${!selected ? 'is-placeholder' : ''} ${selected && !isDisabled ? 'has-clear' : ''}`}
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
              ? 'Loading regions…'
              : selected
                ? selected.name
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
              {selected && !isDisabled && (
                <button
                  type="button"
                  className="pn-combo__clear"
                  aria-label={`Clear ${label}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onChange?.({ region: '', regionCode: '' })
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
                aria-label="Close region selector"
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
                  handleSelect(filtered[activeIndex])
                }
              }}
              placeholder={`Search ${label.toLowerCase()}…`}
              aria-label={`Search ${label}`}
            />
            <div ref={listRef} className="pn-combo__list">
              {filtered.length === 0 ? (
                <p className="pn-combo__empty">No matching regions found.</p>
              ) : (
                filtered.map((r, idx) => {
                  const isSelected = Boolean(
                    selected &&
                      ((r.code && selected.code && r.code === selected.code) ||
                        r.name.toLowerCase() === selected.name.toLowerCase()),
                  )
                  const isActive = idx === activeIndex
                  return (
                    <button
                      key={`${r.code || 'ALL'}-${r.name}`}
                      data-idx={idx}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`pn-combo__option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(r)}
                    >
                      <span className="pn-combo__option-main">
                        <span className="pn-combo__option-name">{r.name}</span>
                      </span>
                      {r.code && <span className="pn-combo__option-meta">{r.code}</span>}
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
