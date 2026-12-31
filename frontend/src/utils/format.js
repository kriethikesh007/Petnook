export const SPECIES_OPTIONS = [
  { key: 'ALL', label: 'All pets', plural: 'All' },
  { key: 'DOG', label: 'Dog', plural: 'Dogs', asset: '/assets/species-dog.jpg' },
  { key: 'CAT', label: 'Cat', plural: 'Cats', asset: '/assets/species-cat.jpg' },
  { key: 'BIRD', label: 'Bird', plural: 'Birds', asset: '/assets/species-bird.jpg' },
  { key: 'OTHER', label: 'Other', plural: 'Other', asset: '/assets/species-other.jpg' },
]

export function getSpeciesAsset(species) {
  const match = SPECIES_OPTIONS.find((s) => s.key === species)
  return match?.asset || '/assets/species-other.jpg'
}

export const LISTING_TYPES = {
  ADOPTION: {
    key: 'ADOPTION',
    navLabel: 'Adopt',
    headingLead: 'Pets for',
    headingAccent: 'adoption',
    badge: 'For adoption',
  },
  REHOMING: {
    key: 'REHOMING',
    navLabel: 'Rehome',
    headingLead: 'Pets for',
    headingAccent: 'rehoming',
    badge: 'For rehoming',
  },
  SALE: {
    key: 'SALE',
    navLabel: 'Marketplace',
    headingLead: 'Pets on',
    headingAccent: 'marketplace',
    badge: 'For sale',
  },
}

export function getSpeciesLabel(species) {
  const match = SPECIES_OPTIONS.find((s) => s.key === species)
  return match ? match.label : 'Pet'
}

export function formatGender(gender) {
  if (gender === 'MALE') return 'Male'
  if (gender === 'FEMALE') return 'Female'
  return ''
}

export function formatAge(ageMonths, locale = 'en') {
  if (ageMonths === null || ageMonths === undefined || Number.isNaN(Number(ageMonths))) {
    return ''
  }
  const months = Math.max(0, Math.round(Number(ageMonths)))
  try {
    const nf = new Intl.NumberFormat(locale)
    if (months < 12) {
      return `${nf.format(months)} ${months === 1 ? 'month' : 'months'}`
    }
    const years = Math.floor(months / 12)
    return `${nf.format(years)} ${years === 1 ? 'year' : 'years'}`
  } catch {
    if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`
    const years = Math.floor(months / 12)
    return `${years} ${years === 1 ? 'year' : 'years'}`
  }
}

/**
 * Formats a listing price using an explicit ISO 4217 currency code when supplied.
 * Never infers currency from city or locale when absent.
 */
export function formatListingPrice(price, currency = '', locale = 'en') {
  if (price === null || price === undefined || Number.isNaN(Number(price))) {
    return 'Price not provided'
  }
  const num = Number(price)
  const code = String(currency || '').trim().toUpperCase()
  if (/^[A-Z]{3}$/.test(code)) {
    try {
      const resolved = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
      }).resolvedOptions()
      const maxDigits =
        typeof resolved.maximumFractionDigits === 'number'
          ? resolved.maximumFractionDigits
          : 2
      const hasFraction = !Number.isInteger(num)
      const formatted = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'narrowSymbol',
        minimumFractionDigits: hasFraction ? maxDigits : 0,
        maximumFractionDigits: hasFraction ? maxDigits : 0,
      }).format(num)
      // Always show explicit ISO code when symbol could be ambiguous (e.g. $, ¥, kr)
      return formatted.includes(code) ? formatted : `${formatted} ${code}`
    } catch {
      return `${new Intl.NumberFormat(locale).format(num)} ${code}`
    }
  }
  const formatted = new Intl.NumberFormat(locale).format(num)
  return `${formatted} (currency unspecified)`
}

export function formatDate(iso, locale = 'en') {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso))
  } catch {
    return String(iso).slice(0, 10)
  }
}

export function getFirstSentence(text, maxLength = 74) {
  if (!text) return ''
  const trimmed = text.trim()
  if (trimmed.length <= maxLength) return trimmed
  const sentenceEnd = trimmed.search(/[.!?]\s/)
  if (sentenceEnd > 12 && sentenceEnd <= maxLength) {
    return trimmed.slice(0, sentenceEnd + 1)
  }
  return `${trimmed.slice(0, maxLength - 1).trimEnd()}…`
}

/**
 * Translates raw technical / HTTP errors into calm, human-friendly messages.
 * Keeps full diagnostic details in dev console only.
 */
export function getUserFriendlyError(err, fallback = 'We couldn’t complete that right now. Please try again.') {
  if (import.meta.env.DEV && err) {
    console.warn('[Petnook diagnostics]', err)
  }
  const status = err?.status
  const msg = String(err?.message || '').toLowerCase()

  if (status === 0 || msg.includes('reach the petnook server') || msg.includes('failed to fetch')) {
    return 'We’re having trouble connecting right now. Please check your connection and try again.'
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'The Petnook service is temporarily unavailable. Please try again in a moment.'
  }
  if (status >= 500 || msg.includes('internal server error')) {
    return 'Something went wrong on our end. Please try again shortly.'
  }
  if (status === 401 || msg.includes('no data on header') || msg.includes('unauthorized')) {
    return 'Please sign in to continue.'
  }
  if (err?.message && !/^request failed \(\d+\)$/i.test(err.message)) {
    return err.message
  }
  return fallback
}
