import { LocationSelector } from './LocationSelector'

/**
 * Backward-compatible wrapper around the V6.1 cascading LocationSelector.
 * Preserves existing prop contract used across AuthPage, AccountPage, and ListingEditorPage.
 */
export function LocationFields({
  idPrefix = 'loc',
  city = '',
  region = '',
  regionCode = '',
  country = '',
  countryCode = '',
  onChange,
  errors = {},
  cityRequired = true,
  countryRequired = false,
  allowAll = false,
  layout = 'stacked',
  rowSlot = null,
}) {
  return (
    <LocationSelector
      idPrefix={idPrefix}
      city={city}
      region={region}
      regionCode={regionCode}
      country={country}
      countryCode={countryCode}
      onChange={onChange}
      errors={errors}
      cityRequired={cityRequired}
      countryRequired={countryRequired}
      allowAll={allowAll}
      layout={layout}
      rowSlot={rowSlot}
    />
  )
}
