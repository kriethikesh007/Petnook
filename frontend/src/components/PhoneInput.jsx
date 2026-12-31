import { useEffect, useMemo, useRef, useState } from 'react'
import { getCountryOptions, formatToE164, parseInitialPhone } from '../utils/international'

/**
 * Accessible international phone input with searchable country calling-code selector.
 * Never silently assigns a default country code (e.g. +91) to new or legacy numbers.
 */
export function PhoneInput({
  id = 'phone-input',
  value = '',
  onChange,
  disabled = false,
  required = false,
  allowLegacy = true,
  label = 'Phone number',
  hint = '',
}) {
  const countries = useMemo(() => getCountryOptions(), [])
  const initial = useMemo(() => parseInitialPhone(value), [value])
  const [selectedCountry, setSelectedCountry] = useState(initial.countryCode || '')
  const [countrySearch, setCountrySearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const pickerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)

  useEffect(() => {
    if (!pickerOpen) return
    searchInputRef.current?.focus({ preventScroll: true })
    const onPointerDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [pickerOpen])

  const closeAndRestoreFocus = () => {
    setPickerOpen(false)
    triggerRef.current?.focus({ preventScroll: true })
  }

  const activeCountry = useMemo(
    () => countries.find((c) => c.code === selectedCountry) || null,
    [countries, selectedCountry],
  )

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase()
    if (!q) return countries.slice(0, 60)
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.callingCode.includes(q),
    )
  }, [countries, countrySearch])

  const handleSelectCountry = (code) => {
    setSelectedCountry(code)
    setCountrySearch('')
    const national = parseInitialPhone(value).nationalNumber.replace(/^\+\d+/, '')
    if (national) {
      onChange(formatToE164(code, national))
    } else {
      const c = countries.find((x) => x.code === code)
      if (c) onChange(c.callingCode)
    }
    closeAndRestoreFocus()
  }

  const handleNumberChange = (e) => {
    const raw = e.target.value
    if (raw.startsWith('+')) {
      onChange(raw.replace(/[^\d+\s\-().]/g, ''))
      return
    }
    const cleanDigits = raw.replace(/[^\d\s\-()]/g, '')
    if (selectedCountry) {
      onChange(formatToE164(selectedCountry, cleanDigits))
    } else {
      onChange(cleanDigits)
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ display: 'flex', gap: '8px', position: 'relative' }}>
        <div ref={pickerRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            ref={triggerRef}
            type="button"
            className="btn-secondary"
            disabled={disabled}
            onClick={() => {
              setPickerOpen((o) => {
                if (!o) setActiveIndex(0)
                return !o
              })
            }}
            aria-expanded={pickerOpen}
            aria-haspopup="listbox"
            aria-label="Select country calling code"
            style={{
              height: '100%',
              minHeight: '44px',
              padding: '0 12px',
              fontSize: '0.88rem',
              whiteSpace: 'nowrap',
            }}
          >
            {activeCountry ? `${activeCountry.code} ${activeCountry.callingCode}` : 'Code +'}
          </button>
          {pickerOpen && (
            <div
              role="listbox"
              aria-label="Country calling codes"
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                zIndex: 40,
                width: '260px',
                maxHeight: '280px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                background: '#fffdf8',
                border: '1px solid var(--pn-border-strong, #d9cfc2)',
                borderRadius: '14px',
                boxShadow: '0 14px 32px rgba(28, 22, 18, 0.14)',
                padding: '8px',
              }}
            >
              <input
                ref={searchInputRef}
                type="text"
                value={countrySearch}
                onChange={(e) => {
                  setCountrySearch(e.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault()
                    e.stopPropagation()
                    closeAndRestoreFocus()
                  } else if (e.key === 'ArrowDown' && filteredCountries.length > 0) {
                    e.preventDefault()
                    setActiveIndex((idx) => (idx + 1) % filteredCountries.length)
                  } else if (e.key === 'ArrowUp' && filteredCountries.length > 0) {
                    e.preventDefault()
                    setActiveIndex((idx) => (idx - 1 + filteredCountries.length) % filteredCountries.length)
                  } else if (e.key === 'Enter' && filteredCountries[activeIndex]) {
                    e.preventDefault()
                    handleSelectCountry(filteredCountries[activeIndex].code)
                  }
                }}
                placeholder="Search country or +code…"
                aria-label="Search country or calling code"
                style={{
                  padding: '8px 10px',
                  fontSize: '0.86rem',
                  marginBottom: '6px',
                  borderRadius: '10px',
                  border: '1px solid var(--pn-border, #e6ddd0)',
                }}
              />
              <div style={{ overflowY: 'auto', maxHeight: '210px' }}>
                {filteredCountries.length === 0 ? (
                  <p style={{ padding: '8px', fontSize: '0.84rem', color: 'var(--pn-ink-muted)' }}>
                    No countries found
                  </p>
                ) : (
                  filteredCountries.map((c, idx) => (
                    <button
                      key={c.code}
                      type="button"
                      role="option"
                      aria-selected={c.code === selectedCountry}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectCountry(c.code)}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '0.86rem',
                        background:
                          c.code === selectedCountry || idx === activeIndex
                            ? 'rgba(91, 16, 38, 0.08)'
                            : 'transparent',
                        color: 'var(--pn-ink)',
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.name}
                      </span>
                      <span style={{ color: 'var(--pn-ink-muted)', flexShrink: 0 }}>
                        {c.callingCode}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={handleNumberChange}
          disabled={disabled}
          required={required}
          placeholder={activeCountry ? `${activeCountry.callingCode} …` : '+44 7911 123456'}
          style={{ flex: 1, minWidth: 0 }}
        />
      </div>
      {initial.isLegacy && allowLegacy && !selectedCountry && (
        <span className="field-hint">
          Legacy 10-digit number preserved. Select your country code above when updating to international E.164 format.
        </span>
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}
