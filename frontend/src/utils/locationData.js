/**
 * Lazy-loaded worldwide country → region → city data loader.
 *
 * Fetches compact static JSON chunks from `/data/locations/{CC}.json`
 * (generated from GeoNames CC-BY-4.0 + country-region-data MIT).
 * Keeps 2.4 MB of worldwide city data completely out of the initial JS bundle.
 */

const countryCache = new Map() // CC -> { code, name, regions, cities }
const inflight = new Map() // CC -> Promise

/**
 * Loads regions and cities for an ISO 3166-1 alpha-2 country code.
 * Results are cached in memory for the lifetime of the session.
 */
export async function loadCountryLocations(countryCode) {
  const cc = String(countryCode || '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(cc)) {
    return { code: '', name: '', regions: [], cities: {} }
  }
  if (countryCache.has(cc)) {
    return countryCache.get(cc)
  }
  if (inflight.has(cc)) {
    return inflight.get(cc)
  }

  const promise = fetch(`/data/locations/${cc}.json`, {
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Location data unavailable for ${cc} (${res.status})`)
      }
      const data = await res.json()
      const normalized = {
        code: data?.code || cc,
        name: data?.name || cc,
        regions: Array.isArray(data?.regions) ? data.regions : [],
        cities: data?.cities && typeof data.cities === 'object' ? data.cities : {},
      }
      countryCache.set(cc, normalized)
      return normalized
    })
    .finally(() => {
      inflight.delete(cc)
    })

  inflight.set(cc, promise)
  return promise
}

/**
 * Returns the sorted city list for a given region code (or direct cities when regionCode is empty).
 */
export function getCitiesForRegion(countryData, regionCode) {
  if (!countryData || !countryData.cities) return []
  const key = String(regionCode || '').trim()
  if (key && Array.isArray(countryData.cities[key])) {
    return countryData.cities[key]
  }
  if (!key && Array.isArray(countryData.cities._direct)) {
    return countryData.cities._direct
  }
  return []
}

/**
 * Builds a deterministic, collision-safe city identifier using country + region + city slug.
 */
export function buildCityId(countryCode, regionCode, cityName) {
  const cc = String(countryCode || '').trim().toUpperCase()
  const rc = String(regionCode || '').trim().toUpperCase()
  const slug = String(cityName || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  if (!cc || !slug) return ''
  return rc ? `${cc}:${rc}:${slug}` : `${cc}:_:${slug}`
}
