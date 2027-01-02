import { useEffect, useMemo, useRef, useState } from 'react'
import {
  formatToE164,
  getCallingCodeForCountry,
  getCountryOptions,
  parseInitialPhone,
} from '../utils/international'
import './LocationSelector.css'

/**
 * Accessible international phone input with searchable country calling-code selector.
 *
 * V6.1.1 contract:
 *  - Parent `value` remains a complete E.164 string (e.g. "+919876543210"), legacy 10-digit
 *    string, or empty string "".
 *  - The calling-code dropdown button displays the flag + calling code (e.g. "🇮🇳 +91").
 *  - The `<input type="tel">` ALWAYS displays ONLY the national number (never the calling code).
 *  - Selecting a country in a parent form automatically syncs the calling code dropdown WITHOUT
 *    writing the calling code into the national number input or clearing existing national digits.
 *  - Pasting a full international number (e.g. "+91 98765 43210") updates the calling code and
 *    strips the prefix so the calling code is never duplicated.
 */
export function PhoneInput({
  id = 'phone-input',
  value = '',
  onChange,
  countryCode = '',
  disabled = false,
  required = false,
  allowLegacy = true,
  label = 'Phone number',
  hint = '',
}) {
  const countries = useMemo(() => getCountryOptions(), [])
  const upperPropCountry = String(countryCode || '').trim().toUpperCase()
  const parsedValue = useMemo(
    () => parseInitialPhone(value, upperPropCountry),
    [value, upperPropCountry],
  )
  const [overrideCountry, setOverrideCountry] = useState('')
  const [countrySearch, setCountrySearch] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [restoreFocusCount, setRestoreFocusCount] = useState(0)
  const pickerRef = useRef(null)
  const triggerRef = useRef(null)
  const searchInputRef = useRef(null)
  const listRef = useRef(null)

  // Active ISO country code:
  // 1. User's explicit manual override wins.
  // 2. Otherwise, a saved E.164 value's detected country (disambiguating shared +1 / +44 codes).
  // 3. Otherwise, parent form's selected `countryCode`.
  const selectedCountry = overrideCountry || parsedValue.countryCode || upperPropCountry || ''

  // Display ONLY the national number inside the text input — never repeat the calling code.
  const nationalDisplay = useMemo(() => {
    const raw = String(value || '').trim()
    if (!raw) return ''

    if (raw.startsWith('+')) {
      const calling = selectedCountry
        ? getCallingCodeForCountry(selectedCountry)
        : parsedValue.callingCode || ''
      const callingDigits = calling.replace(/\D/g, '')
      const parsedDigits = String(parsedValue.nationalNumber || '').trim()

      // Calling-code-only values (e.g. "+91") leave the input empty.
      if (parsedDigits && !parsedDigits.startsWith('+')) {
        return parsedDigits
      }
      const allDigits = raw.replace(/\D/g, '')
      if (callingDigits && allDigits.startsWith(callingDigits)) {
        return allDigits.slice(callingDigits.length)
      }
      return allDigits
    }

    return raw
  }, [value, selectedCountry, parsedValue.callingCode, parsedValue.nationalNumber])

  useEffect(() => {
    if (restoreFocusCount > 0) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [restoreFocusCount])

  useEffect(() => {
    if (!pickerOpen) return
    searchInputRef.current?.focus({ preventScroll: true })
    const onPointerDown = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setPickerOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setPickerOpen(false)
        setRestoreFocusCount((n) => n + 1)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [pickerOpen])

  useEffect(() => {
    if (!pickerOpen) return
    const el = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, pickerOpen])

  const closeAndRestoreFocus = () => {
    setPickerOpen(false)
    setCountrySearch('')
    setRestoreFocusCount((n) => n + 1)
  }

  const activeCountry = useMemo(
    () => countries.find((c) => c.code === selectedCountry) || null,
    [countries, selectedCountry],
  )

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase()
    if (!q) return countries
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.callingCode.includes(q),
    )
  }, [countries, countrySearch])

  const handleSelectCountry = (code) => {
    setOverrideCountry(code === upperPropCountry ? '' : code)
    const digits = nationalDisplay.replace(/\D/g, '')
    if (digits) {
      onChange?.(formatToE164(code, digits))
    } else {
      // Never inject a bare calling code like "+91" into the national number field.
      onChange?.('')
    }
    closeAndRestoreFocus()
  }

  const handleNumberChange = (e) => {
    const raw = e.target.value
    const trimmed = raw.trim()

    if (!trimmed) {
      onChange?.('')
      return
    }

    // Handle typing or autofilling a full international number starting with "+"
    if (trimmed.startsWith('+')) {
      const normalized = formatToE164('', trimmed.replace(/[^\d+\s\-().]/g, ''))
      const parsed = parseInitialPhone(normalized, selectedCountry || upperPropCountry)
      if (parsed.countryCode) {
        setOverrideCountry(parsed.countryCode === upperPropCountry ? '' : parsed.countryCode)
      }
      // If user only typed a bare calling code (e.g. "+91"), emit empty so national stays empty
      const callingDigits = (parsed.callingCode || '').replace(/\D/g, '')
      const totalDigits = normalized.replace(/\D/g, '')
      if (callingDigits && totalDigits === callingDigits) {
        onChange?.('')
        return
      }
      onChange?.(normalized)
      return
    }

    const cleanDigits = raw.replace(/\D/g, '')
    if (!cleanDigits) {
      onChange?.('')
      return
    }

    if (selectedCountry) {
      onChange?.(formatToE164(selectedCountry, cleanDigits))
    } else {
      onChange?.(cleanDigits)
    }
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || ''
    const trimmed = pasted.trim()
    if (!trimmed) return

    if (trimmed.startsWith('+')) {
      e.preventDefault()
      const normalized = formatToE164('', trimmed.replace(/[^\d+]/g, ''))
      const parsed = parseInitialPhone(normalized, selectedCountry || upperPropCountry)
      if (parsed.countryCode) {
        setOverrideCountry(parsed.countryCode === upperPropCountry ? '' : parsed.countryCode)
      }
      onChange?.(normalized)
    }
  }

  const placeholder =
    activeCountry?.code === 'IN'
      ? '98765 43210'
      : activeCountry?.code === 'US' || activeCountry?.code === 'CA'
        ? '415 555 0199'
        : activeCountry?.code === 'GB'
          ? '7911 123456'
          : 'Phone number'

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ display: 'flex', gap: '8px', position: 'relative' }}>
        <div ref={pickerRef} style={{ position: 'relative', flexShrink: 0 }}>
          <button
            ref={triggerRef}
            type="button"
            className="pn-combo__trigger"
            disabled={disabled}
            onClick={() => {
              setPickerOpen((o) => {
                if (!o) setActiveIndex(0)
                return !o
              })
            }}
            aria-expanded={pickerOpen}
            aria-haspopup="listbox"
            aria-label={
              activeCountry
                ? `Country calling code: ${activeCountry.name} ${activeCountry.callingCode}`
                : 'Select country calling code'
            }
            style={{
              width: 'auto',
              minHeight: '46px',
              padding: '0 10px',
              fontSize: '0.88rem',
              whiteSpace: 'nowrap',
              gap: '5px',
            }}
          >
            {activeCountry ? (
              <>
                <span className="pn-combo__flag" aria-hidden="true">
                  {activeCountry.flag}
                </span>
                <span>{activeCountry.callingCode}</span>
                <span aria-hidden="true" className={`pn-combo__chevron ${pickerOpen ? 'is-open' : ''}`}>
                  ▾
                </span>
              </>
            ) : (
              <>
                <span>Code +</span>
                <span aria-hidden="true" className={`pn-combo__chevron ${pickerOpen ? 'is-open' : ''}`}>
                  ▾
                </span>
              </>
            )}
          </button>

          {pickerOpen && (
            <>
              <div className="pn-combo__backdrop" onClick={closeAndRestoreFocus} aria-hidden="true" />
              <div
                role="listbox"
                aria-label="Country calling codes"
                className="pn-combo__panel"
                style={{ width: '280px', right: 'auto' }}
              >
                <div className="pn-combo__sheet-header">
                  <span className="pn-combo__sheet-title">Country calling code</span>
                  <button
                    type="button"
                    className="pn-combo__sheet-close"
                    aria-label="Close calling code selector"
                    onClick={closeAndRestoreFocus}
                  >
                    ×
                  </button>
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  className="pn-combo__search"
                  value={countrySearch}
                  onChange={(e) => {
                    setCountrySearch(e.target.value)
                    setActiveIndex(0)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && filteredCountries.length > 0) {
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
                />
                <div ref={listRef} className="pn-combo__list">
                  {filteredCountries.length === 0 ? (
                    <p className="pn-combo__empty">No countries found.</p>
                  ) : (
                    filteredCountries.map((c, idx) => {
                      const isSelected = c.code === selectedCountry
                      const isActive = idx === activeIndex
                      return (
                        <button
                          key={c.code}
                          data-idx={idx}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`pn-combo__option ${isSelected ? 'is-selected' : ''} ${isActive ? 'is-active' : ''}`}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleSelectCountry(c.code)}
                        >
                          <span className="pn-combo__option-main">
                            <span className="pn-combo__flag" aria-hidden="true">
                              {c.flag}
                            </span>
                            <span className="pn-combo__option-name">{c.name}</span>
                          </span>
                          <span className="pn-combo__option-meta">{c.callingCode}</span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={nationalDisplay}
          onChange={handleNumberChange}
          onPaste={handlePaste}
          disabled={disabled}
          required={required}
          placeholder={placeholder}
          style={{ flex: 1, minWidth: 0, minHeight: '46px' }}
        />
      </div>
      {parsedValue.isLegacy && allowLegacy && !selectedCountry && (
        <span className="field-hint">
          Legacy 10-digit number preserved. Select your country code above when updating to international E.164 format.
        </span>
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  )
}
