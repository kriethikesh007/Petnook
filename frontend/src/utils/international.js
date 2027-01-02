import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js'
export {
  getCurrenciesForCountry,
  getDefaultCurrencyForCountry,
  getRegionLabelForCountry,
} from './countryCurrency.js'

const POPULAR_COUNTRIES = ['US', 'GB', 'IN', 'CA', 'AU', 'DE', 'FR', 'JP', 'SG', 'AE']
const POPULAR_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'SGD', 'AED']

const FALLBACK_CURRENCIES = [
  'AED', 'ARS', 'AUD', 'BDT', 'BHD', 'BRL', 'CAD', 'CHF', 'CLP', 'CNY',
  'COP', 'CZK', 'DKK', 'EGP', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS',
  'INR', 'JPY', 'KES', 'KRW', 'KWD', 'LKR', 'MXN', 'MYR', 'NGN', 'NOK',
  'NZD', 'OMR', 'PEN', 'PHP', 'PKR', 'PLN', 'QAR', 'RON', 'SAR', 'SEK',
  'SGD', 'THB', 'TRY', 'TWD', 'UAH', 'USD', 'VND', 'ZAR',
]

/**
 * Converts an ISO 3166-1 alpha-2 country code into its Unicode flag emoji.
 * Returns empty string for invalid codes.
 */
export function getCountryFlag(countryCode) {
  const code = String(countryCode || '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) return ''
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65,
  )
}

function getRegionDisplayName(code, locale = 'en') {
  try {
    const dn = new Intl.DisplayNames([locale], { type: 'region' })
    return dn.of(code) || code
  } catch {
    return code
  }
}

function getCurrencyDisplayName(code, locale = 'en') {
  try {
    const dn = new Intl.DisplayNames([locale], { type: 'currency' })
    return dn.of(code) || code
  } catch {
    return code
  }
}

const currencySymbolCache = new Map()
export function getCurrencySymbol(code, locale = 'en') {
  const upper = String(code || '').trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(upper)) return ''
  const cacheKey = `${locale}:${upper}`
  if (currencySymbolCache.has(cacheKey)) return currencySymbolCache.get(cacheKey)
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: upper,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0)
    const sym = parts.find((p) => p.type === 'currency')?.value || upper
    currencySymbolCache.set(cacheKey, sym)
    return sym
  } catch {
    currencySymbolCache.set(cacheKey, upper)
    return upper
  }
}

let cachedCountries = null
export function getCountryOptions(locale = 'en') {
  if (cachedCountries) return cachedCountries
  const list = getCountries().map((code) => {
    const name = getRegionDisplayName(code, locale)
    const callingCode = `+${getCountryCallingCode(code)}`
    return {
      code,
      name,
      flag: getCountryFlag(code),
      callingCode,
      popular: POPULAR_COUNTRIES.includes(code),
    }
  })

  list.sort((a, b) => {
    if (a.popular !== b.popular) return a.popular ? -1 : 1
    if (a.popular && b.popular) {
      return POPULAR_COUNTRIES.indexOf(a.code) - POPULAR_COUNTRIES.indexOf(b.code)
    }
    return a.name.localeCompare(b.name)
  })
  cachedCountries = list
  return list
}

export function getCallingCodeForCountry(countryCode) {
  const code = String(countryCode || '').trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) return ''
  try {
    return `+${getCountryCallingCode(code)}`
  } catch {
    return ''
  }
}

let cachedCurrencies = null
export function getCurrencyOptions(locale = 'en') {
  if (cachedCurrencies) return cachedCurrencies
  const rawCodes =
    typeof Intl !== 'undefined' && typeof Intl.supportedValuesOf === 'function'
      ? Intl.supportedValuesOf('currency').map((c) => c.toUpperCase())
      : FALLBACK_CURRENCIES

  const set = new Set([...POPULAR_CURRENCIES, ...rawCodes])
  const list = Array.from(set)
    .filter((code) => /^[A-Z]{3}$/.test(code))
    .map((code) => ({
      code,
      name: getCurrencyDisplayName(code, locale),
      symbol: getCurrencySymbol(code, locale),
      popular: POPULAR_CURRENCIES.includes(code),
    }))

  list.sort((a, b) => {
    if (a.popular !== b.popular) return a.popular ? -1 : 1
    if (a.popular && b.popular) {
      return POPULAR_CURRENCIES.indexOf(a.code) - POPULAR_CURRENCIES.indexOf(b.code)
    }
    return a.code.localeCompare(b.code)
  })
  cachedCurrencies = list
  return list
}

export function isValidCurrencyCode(code) {
  if (typeof code !== 'string') return false
  const upper = code.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(upper)) return false
  return getCurrencyOptions().some((c) => c.code === upper)
}

export function getCurrencyFractionDigits(code) {
  const upper = String(code || '').trim().toUpperCase()
  if (!isValidCurrencyCode(upper)) return 2
  try {
    const resolved = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: upper,
    }).resolvedOptions()
    return typeof resolved.maximumFractionDigits === 'number'
      ? resolved.maximumFractionDigits
      : 2
  } catch {
    return 2
  }
}

/**
 * Parses a raw phone string into { countryCode, callingCode, nationalNumber, isLegacy }.
 * Respects `preferredCountry` when multiple countries share a calling code (e.g. +1 US/CA).
 */
export function parseInitialPhone(rawPhone = '', preferredCountry = '') {
  const trimmed = String(rawPhone || '').trim()
  const pref = String(preferredCountry || '').trim().toUpperCase()
  if (!trimmed) return { countryCode: '', callingCode: '', nationalNumber: '', isLegacy: false }
  if (trimmed.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(trimmed)
    if (parsed) {
      const callingCode = `+${parsed.countryCallingCode}`
      // Preserve preferredCountry if it shares the exact same calling code (e.g. US vs CA on +1)
      let resolvedCountry = parsed.country || ''
      if (pref && getCallingCodeForCountry(pref) === callingCode) {
        resolvedCountry = pref
      } else if (callingCode === '+44' && ['GG', 'IM', 'JE'].includes(resolvedCountry)) {
        resolvedCountry = 'GB'
      } else if (callingCode === '+1' && !resolvedCountry) {
        resolvedCountry = 'US'
      }
      return {
        countryCode: resolvedCountry,
        callingCode,
        nationalNumber: parsed.nationalNumber,
        isLegacy: false,
      }
    }
    return { countryCode: pref || '', callingCode: '', nationalNumber: trimmed, isLegacy: false }
  }
  if (/^[0-9]{10}$/.test(trimmed)) {
    return { countryCode: '', callingCode: '', nationalNumber: trimmed, isLegacy: true }
  }
  return { countryCode: '', callingCode: '', nationalNumber: trimmed, isLegacy: false }
}

/**
 * Normalizes a pasted or typed phone value into E.164 format while preventing
 * duplicate calling codes (e.g. pasting "+91 98765 43210" when IN (+91) is active).
 */
export function formatToE164(countryCode, inputDigits) {
  const clean = String(inputDigits || '').trim()
  if (!clean) return ''

  if (clean.startsWith('+')) {
    // Collapse accidental double leading plus/calling code (e.g. "+91+9198...")
    const collapsed = clean.replace(/^\+(\d+)\+\1/, '+$1')
    const compact = collapsed.replace(/[\s\-().]/g, '')
    const parsed = parsePhoneNumberFromString(compact)
    return parsed?.number || compact
  }

  if (countryCode) {
    const calling = getCallingCodeForCountry(countryCode).replace(/^\+/, '')
    if (!calling) return clean.replace(/[\s\-().]/g, '')
    let digitsOnly = clean.replace(/\D/g, '')
    // Guard against pasting calling code digits twice when number is clearly longer than a national number
    if (digitsOnly.startsWith(calling + calling) && digitsOnly.length > calling.length * 2 + 5) {
      digitsOnly = digitsOnly.slice(calling.length * 2)
    } else if (digitsOnly.startsWith(calling) && digitsOnly.length > calling.length + 9) {
      digitsOnly = digitsOnly.slice(calling.length)
    }
    const candidate = `+${calling}${digitsOnly}`
    const parsed = parsePhoneNumberFromString(candidate)
    return parsed?.number || candidate
  }

  return clean.replace(/[\s\-().]/g, '')
}

export function validateInternationalPhone(value, { allowLegacy = true } = {}) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return false
  if (trimmed.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(trimmed)
    if (parsed && parsed.isPossible() && /^\+[1-9]\d{6,14}$/.test(parsed.number)) {
      return true
    }
    return /^\+[1-9]\d{6,14}$/.test(trimmed.replace(/[\s\-().]/g, ''))
  }
  return allowLegacy && /^[0-9]{10}$/.test(trimmed.replace(/[\s\-().]/g, ''))
}

export function formatLocation(entity) {
  if (!entity) return ''
  const parts = [entity.city, entity.region, entity.country]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
  return parts.join(', ')
}
