import { useMemo } from 'react'
import { getCountryOptions } from '../utils/international'

/**
 * Backward-compatible worldwide location fields:
 * Country (optional for legacy preservation, recommended for new entries),
 * State/Region (optional — not all countries use state subdivisions),
 * City (required, supports international & accented characters).
 */
export function LocationFields({
  idPrefix = 'loc',
  city = '',
  region = '',
  country = '',
  countryCode = '',
  onChange,
  errors = {},
  cityRequired = true,
}) {
  const countries = useMemo(() => getCountryOptions(), [])

  const handleCountrySelect = (e) => {
    const code = e.target.value
    if (!code) {
      onChange({ countryCode: '', country: '' })
      return
    }
    const found = countries.find((c) => c.code === code)
    onChange({
      countryCode: code,
      country: found ? found.name : country,
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${idPrefix}-country`}>Country</label>
          <select
            id={`${idPrefix}-country`}
            value={countryCode}
            onChange={handleCountrySelect}
            style={{ height: '46px' }}
          >
            <option value="">Select country…</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-region`}>State / Region</label>
          <input
            id={`${idPrefix}-region`}
            type="text"
            value={region}
            onChange={(e) => onChange({ region: e.target.value })}
            placeholder="Optional region"
            maxLength={120}
            style={{ height: '46px' }}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-city`}>City {cityRequired ? '*' : ''}</label>
        <input
          id={`${idPrefix}-city`}
          type="text"
          value={city}
          onChange={(e) => onChange({ city: e.target.value })}
          placeholder="e.g. London, Tokyo, Jaipur, São Paulo"
          maxLength={120}
          required={cityRequired}
        />
        {errors.city && <span className="field-error">{errors.city}</span>}
      </div>
    </div>
  )
}
