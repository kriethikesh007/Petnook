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
  if (city.length < 3) {
    errors.city = 'City must be at least 3 characters.'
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
    const priceNum = Number(values.price)
    if (values.price === '' || values.price === null || Number.isNaN(priceNum) || priceNum < 0) {
      errors.price = 'Price must be 0 or greater.'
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
  return /^[0-9]{10}$/.test((phone || '').trim())
}
