import { useEffect, useMemo, useState } from 'react'
import { CountrySelect } from './CountrySelect'
import { RegionSelect } from './RegionSelect'
import { CitySelect } from './CitySelect'
import { getCountryOptions, getRegionLabelForCountry } from '../utils/international'
import {
  buildCityId,
  getCitiesForRegion,
  loadCountryLocations,
} from '../utils/locationData'
import './LocationSelector.css'

/**
 * Reusable hierarchical worldwide location selector:
 *   Country → State / Province / Region / Emirate / Prefecture → City
 *
 * Features:
 *  - Lazy-loads per-country GeoNames data chunks (zero initial bundle bloat)
 *  - Disables Region until Country is selected
 *  - Disables City until required parent region is selected (supports countries without regions)
 *  - Resets incompatible Region/City when Country changes, and City when Region changes
 *  - Explicit "City not listed" fallback only when genuinely missing
 *  - Searchable, keyboard-accessible, mobile bottom-sheet dropdowns
 */
export function LocationSelector({
  idPrefix = 'loc',
  countryCode = '',
  region = '',
  regionCode = '',
  city = '',
  onChange,
  errors = {},
  cityRequired = true,
  countryRequired = false,
  allowAll = false,
  allowCustomCityFallback = true,
  layout = 'stacked', // 'stacked' (2+1) | 'row' (3 columns on desktop)
  rowSlot = null, // Optional element placed beside Country in Row 1 (with Region + City in Row 2)
}) {
  const countries = useMemo(() => getCountryOptions(), [])
  const [loadedState, setLoadedState] = useState({ code: '', data: null, error: '' })
  const [reloadTick, setReloadTick] = useState(0)

  const upperCountry = String(countryCode || '').trim().toUpperCase()
  const isValidCountry = /^[A-Z]{2}$/.test(upperCountry)

  useEffect(() => {
    if (!isValidCountry) return
    let active = true
    loadCountryLocations(upperCountry)
      .then((data) => {
        if (!active) return
        setLoadedState({ code: upperCountry, data, error: '' })
      })
      .catch(() => {
        if (!active) return
        setLoadedState({
          code: upperCountry,
          data: null,
          error: 'Could not load regions and cities for this country.',
        })
      })
    return () => {
      active = false
    }
  }, [upperCountry, isValidCountry, reloadTick])

  const countryData = isValidCountry && loadedState.code === upperCountry ? loadedState.data : null
  const loadError = isValidCountry && loadedState.code === upperCountry ? loadedState.error : ''
  const loading = isValidCountry && loadedState.code !== upperCountry

  const regions = useMemo(() => countryData?.regions || [], [countryData])
  const hasRegions = regions.length > 0

  // Resolve regionCode from legacy region name if only `region` string was stored
  const resolvedRegionCode = useMemo(() => {
    if (regionCode && regions.some((r) => r.code === regionCode)) {
      return regionCode
    }
    if (region && regions.length > 0) {
      const lower = region.trim().toLowerCase()
      const match = regions.find((r) => r.name.toLowerCase() === lower)
      if (match) return match.code
    }
    return regionCode || ''
  }, [regionCode, region, regions])

  const cities = useMemo(() => {
    if (!countryData) return []
    if (!hasRegions) return getCitiesForRegion(countryData, '')
    if (!resolvedRegionCode) return []
    return getCitiesForRegion(countryData, resolvedRegionCode)
  }, [countryData, hasRegions, resolvedRegionCode])

  const regionLabel = useMemo(
    () => getRegionLabelForCountry(upperCountry),
    [upperCountry],
  )

  const handleCountryChange = (nextCode) => {
    const cleanCode = String(nextCode || '').trim().toUpperCase()
    const match = countries.find((c) => c.code === cleanCode)
    onChange?.({
      countryCode: cleanCode,
      country: match ? match.name : '',
      region: '',
      regionCode: '',
      city: '',
      cityId: '',
      locationId: '',
    })
  }

  const handleRegionChange = ({ region: nextRegion, regionCode: nextRegionCode }) => {
    onChange?.({
      region: nextRegion,
      regionCode: nextRegionCode,
      city: '',
      cityId: '',
      locationId: '',
    })
  }

  const handleCityChange = (nextCity) => {
    const id = nextCity ? buildCityId(upperCountry, resolvedRegionCode, nextCity) : ''
    onChange?.({
      city: nextCity,
      cityId: id,
      locationId: id,
      ...(resolvedRegionCode && !regionCode ? { regionCode: resolvedRegionCode } : {}),
    })
  }

  const regionDisabled = !upperCountry || loading || (!hasRegions && !loadError && Boolean(countryData))
  const cityDisabled = !upperCountry || loading || (hasRegions && !resolvedRegionCode && !loadError)

  const cityPlaceholder = !upperCountry
    ? 'Select country first'
    : hasRegions && !resolvedRegionCode
      ? `Select ${regionLabel.toLowerCase()} first`
      : cities.length === 0 && !loading
        ? 'Enter city'
        : 'Select city…'

  const countryEl = (
    <CountrySelect
      id={`${idPrefix}-country`}
      name={allowAll ? 'countryCode' : undefined}
      value={upperCountry}
      onChange={handleCountryChange}
      label="Country"
      allowAll={allowAll}
      allLabel="All countries"
      required={countryRequired}
      error={errors.countryCode || errors.country}
    />
  )

  const regionEl = (
    <RegionSelect
      id={`${idPrefix}-region`}
      name={allowAll ? 'region' : undefined}
      regions={regions}
      value={region}
      regionCode={resolvedRegionCode}
      onChange={handleRegionChange}
      label={regionLabel}
      allowAll={allowAll}
      allLabel={`All ${regionLabel.toLowerCase()}s`}
      placeholder={
        !upperCountry
          ? 'Select country first'
          : !hasRegions && countryData
            ? 'Not applicable'
            : `Select ${regionLabel.toLowerCase()}…`
      }
      disabled={regionDisabled}
      loading={loading}
      error={errors.region}
    />
  )

  const cityEl = (
    <CitySelect
      id={`${idPrefix}-city`}
      name={allowAll ? 'city' : undefined}
      cities={cities}
      value={city}
      onChange={handleCityChange}
      label="City"
      allowAll={allowAll}
      allLabel="All cities"
      allowCustomFallback={allowCustomCityFallback}
      placeholder={cityPlaceholder}
      required={cityRequired}
      disabled={cityDisabled && !loadError}
      loading={loading}
      error={errors.city}
    />
  )

  return (
    <div className="pn-loc">
      {rowSlot ? (
        <>
          <div className="pn-loc__grid">
            {countryEl}
            {rowSlot}
          </div>
          <div className="pn-loc__grid">
            {regionEl}
            {cityEl}
          </div>
        </>
      ) : layout === 'row' ? (
        <div className="pn-loc__grid pn-loc__grid--three">
          {countryEl}
          {regionEl}
          {cityEl}
        </div>
      ) : (
        <>
          <div className="pn-loc__grid">
            {countryEl}
            {regionEl}
          </div>
          {cityEl}
        </>
      )}

      {loadError && (
        <div className="pn-loc__error-bar" role="alert">
          <span>{loadError}</span>
          <button
            type="button"
            className="pn-loc__retry-btn"
            onClick={() => {
              setLoadedState({ code: '', data: null, error: '' })
              setReloadTick((t) => t + 1)
            }}
          >
            Retry
          </button>
        </div>
      )}
    </div>
  )
}
