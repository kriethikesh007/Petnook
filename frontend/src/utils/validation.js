import {
  getCurrencyFractionDigits,
  isValidCurrencyCode,
  validateInternationalPhone,
} from './international'

export function validatePetForm(values, { requireImages = true, filesCount = 0 } = {}) {
  const errors = {}

  const name = (values.name || '').trim()
  if (name.length < 3) {
    errors.name = 'Pet name must be at least 3 characters.'
  }

  if (!['DOG', 'CAT', 'BIRD', 'OTHER'].includes(values.species)) {
    errors.species = 'Please choose a species.'
  }

  const breed = (values.breed || '').trim()
  if (breed.length < 3) {
    errors.breed = 'Breed must be at least 3 characters.'
  }

  if (!['MALE', 'FEMALE'].includes(values.gender)) {
    errors.gender = 'Please choose a gender.'
  }

  const city = (values.city || '').trim()
  if (city.length < 2) {
    errors.city = 'City must be at least 2 characters.'
  }

  const ageNum = Number(values.ageMonths)
  if (values.ageMonths === '' || values.ageMonths === null || Number.isNaN(ageNum) || ageNum < 0) {
    errors.ageMonths = 'Age in months must be 0 or greater.'
  }

  const description = (values.description || '').trim()
  if (description.length < 5) {
    errors.description = 'Description must be at least 5 characters.'
  }

  if (!['ADOPTION', 'REHOMING', 'SALE'].includes(values.listingType)) {
    errors.listingType = 'Please choose a listing type.'
  }

  if (values.listingType === 'REHOMING') {
    const reason = (values.rehomingReason || '').trim()
    if (reason.length < 5) {
      errors.rehomingReason = 'Rehoming reason must be at least 5 characters.'
    }
  }

  if (values.listingType === 'SALE') {
    const currency = String(values.currency || '').trim().toUpperCase()
    if (!currency) {
      errors.currency = 'Please select a valid ISO 4217 currency.'
    } else if (!isValidCurrencyCode(currency)) {
      errors.currency = `Unsupported currency code: ${currency}`
    }

    const priceStr = String(values.price ?? '').trim()
    const priceNum = Number(priceStr)
    if (priceStr === '' || values.price === null || Number.isNaN(priceNum) || priceNum < 0) {
      errors.price = 'Price must be 0 or greater.'
    } else if (currency && isValidCurrencyCode(currency) && priceStr.includes('.')) {
      const rawDecimals = priceStr.split('.')[1]
      let end = rawDecimals.length
      while (end > 0 && rawDecimals[end - 1] === '0') {
        end -= 1
      }
      const decimals = rawDecimals.slice(0, end)
      const maxDecimals = getCurrencyFractionDigits(currency)
      if (decimals.length > maxDecimals) {
        errors.price =
          maxDecimals === 0
            ? `${currency} does not use decimal places.`
            : `${currency} supports up to ${maxDecimals} decimal places.`
      }
    }
  }

  if (requireImages && filesCount < 1) {
    errors.images = 'Please add at least 1 photo (up to 5).'
  }

  if (filesCount > 5) {
    errors.images = 'You can upload a maximum of 5 photos.'
  }

  return errors
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const MAX_IMAGE_BYTES = 1 * 1024 * 1024
export const MAX_IMAGE_COUNT = 5

export function validateImageFile(file) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return `${file.name}: Only JPG, PNG and WEBP images are allowed.`
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `${file.name}: Must be 1 MB or smaller.`
  }
  return null
}

export function validatePhone10(phone) {
  return validateInternationalPhone(phone, { allowLegacy: true })
}

export { validateInternationalPhone }
