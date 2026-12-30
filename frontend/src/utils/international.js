import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js'

const POPULAR_COUNTRIES = ['US', 'GB', 'IN', 'CA', 'AU', 'DE', 'FR', 'JP', 'SG', 'AE']
const POPULAR_CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'JPY', 'AUD', 'CAD', 'SGD', 'AED']

const FALLBACK_CURRENCIES = [
  'AED', 'ARS', 'AUD', 'BDT', 'BHD', 'BRL', 'CAD', 'CHF', 'CLP', 'CNY',
  'COP', 'CZK', 'DKK', 'EGP', 'EUR', 'GBP', 'HKD', 'HUF', 'IDR', 'ILS',
  'INR', 'JPY', 'KES', 'KRW', 'KWD', 'LKR', 'MXN', 'MYR', 'NGN', 'NOK',
  'NZD', 'OMR', 'PEN', 'PHP', 'PKR', 'PLN', 'QAR', 'RON', 'SAR', 'SEK',
  'SGD', 'THB', 'TRY', 'TWD', 'UAH', 'USD', 'VND', 'ZAR',
]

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

let cachedCountries = null
export function getCountryOptions(locale = 'en') {
  if (cachedCountries) return cachedCountries
  const list = getCountries().map((code) => {
    const name = getRegionDisplayName(code, locale)
    const callingCode = `+${getCountryCallingCode(code)}`
    return {
      code,
      name,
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

export function parseInitialPhone(rawPhone = '') {
  const trimmed = String(rawPhone || '').trim()
  if (!trimmed) return { countryCode: '', nationalNumber: '', isLegacy: false }
  if (trimmed.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(trimmed)
    if (parsed) {
      return {
        countryCode: parsed.country || '',
        callingCode: `+${parsed.countryCallingCode}`,
        nationalNumber: parsed.nationalNumber,
        isLegacy: false,
      }
    }
    return { countryCode: '', nationalNumber: trimmed, isLegacy: false }
  }
  if (/^[0-9]{10}$/.test(trimmed)) {
    return { countryCode: '', nationalNumber: trimmed, isLegacy: true }
  }
  return { countryCode: '', nationalNumber: trimmed, isLegacy: false }
}

export function formatToE164(countryCode, nationalDigits) {
  const clean = String(nationalDigits || '').trim()
  if (!clean) return ''
  if (clean.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(clean)
    return parsed?.number || clean.replace(/[\s\-().]/g, '')
  }
  if (countryCode) {
    const calling = getCountryCallingCode(countryCode)
    const digitsOnly = clean.replace(/\D/g, '')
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
