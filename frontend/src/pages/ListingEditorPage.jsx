import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { EmptyState } from '../components/EmptyState'
import { CurrencySelect } from '../components/CurrencySelect'
import { LocationFields } from '../components/LocationFields'
import { ArrowLeftIcon, UploadIcon } from '../components/Icons'
import OrigamiSelect from '../components/OrigamiSelect'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import { getCurrencyFractionDigits } from '../utils/international'
import {
  MAX_IMAGE_COUNT,
  validateImageFile,
  validatePetForm,
} from '../utils/validation'
import './SecondaryPages.css'

const INITIAL_VALUES = {
  name: '',
  species: 'DOG',
  breed: '',
  gender: 'FEMALE',
  city: '',
  region: '',
  country: '',
  countryCode: '',
  ageMonths: '',
  listingType: 'ADOPTION',
  description: '',
  rehomingReason: '',
  price: '',
  currency: '',
}

export function ListingEditorPage({ petId = null }) {
  const isEditing = Boolean(petId)
  const { isAuthenticated, loading: authLoading, user } = useAuth()
  const { navigate, fullPath } = useRouter()
  const { showToast } = useToast()

  const [values, setValues] = useState(() => ({
    ...INITIAL_VALUES,
    city: !isEditing && user?.city ? user.city : '',
    region: !isEditing && user?.region ? user.region : '',
    country: !isEditing && user?.country ? user.country : '',
    countryCode: !isEditing && user?.countryCode ? user.countryCode : '',
  }))
  const [errors, setErrors] = useState({})
  const [fileEntries, setFileEntries] = useState([]) // { id, file, url }
  const [fileErrors, setFileErrors] = useState([])
  const [existingImages, setExistingImages] = useState([])
  const [loadingListing, setLoadingListing] = useState(isEditing)
  const [loadError, setLoadError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fileInputRef = useRef(null)
  const replaceIndexRef = useRef(null)

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`, { replace: true })
    }
  }, [authLoading, isAuthenticated, navigate, fullPath])

  useEffect(() => {
    if (!isEditing || !isAuthenticated) return
    let cancelled = false
    api
      .getMyPets()
      .then((res) => {
        if (cancelled) return
        const found = (res?.pets || []).find((p) => String(p._id) === String(petId))
        if (!found) {
          setLoadError('Listing not found in your account.')
          return
        }
        if (found.status === 'CLOSED' || found.status === 'REMOVED') {
          setLoadError('Closed or removed listings cannot be edited.')
          return
        }
        setValues({
          name: found.name || '',
          species: found.species || 'DOG',
          breed: found.breed || '',
          gender: found.gender || 'FEMALE',
          city: found.city || '',
          region: found.region || '',
          country: found.country || '',
          countryCode: found.countryCode || '',
          ageMonths: found.ageMonths !== undefined ? String(found.ageMonths) : '',
          listingType: found.listingType || 'ADOPTION',
          description: found.description || '',
          rehomingReason: found.rehomingReason || '',
          price: found.price !== undefined ? String(found.price) : '',
          currency: found.currency || '',
        })
        setExistingImages(Array.isArray(found.images) ? found.images : [])
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message || 'Could not load listing.')
      })
      .finally(() => {
        if (!cancelled) setLoadingListing(false)
      })
    return () => {
      cancelled = true
    }
  }, [isEditing, isAuthenticated, petId])

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      fileEntries.forEach((entry) => URL.revokeObjectURL(entry.url))
    }
  }, [fileEntries])

  const updateField = (name, val) => {
    setValues((prev) => ({ ...prev, [name]: val }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const handleFilesSelected = (fileList) => {
    const incoming = Array.from(fileList || [])
    if (incoming.length === 0) return

    const newErrors = []
    if (replaceIndexRef.current !== null) {
      const idx = replaceIndexRef.current
      replaceIndexRef.current = null
      const file = incoming[0]
      const msg = validateImageFile(file)
      if (msg) {
        setFileErrors([msg])
        return
      }
      setFileEntries((prev) => {
        const next = [...prev]
        if (next[idx]) URL.revokeObjectURL(next[idx].url)
        next[idx] = { id: `${Date.now()}-${Math.random()}`, file, url: URL.createObjectURL(file) }
        return next
      })
      setFileErrors([])
      return
    }

    const availableSlots = MAX_IMAGE_COUNT - fileEntries.length
    if (availableSlots <= 0) {
      setFileErrors([`You can upload a maximum of ${MAX_IMAGE_COUNT} photos.`])
      return
    }

    const accepted = []
    incoming.forEach((file) => {
      const msg = validateImageFile(file)
      if (msg) {
        newErrors.push(msg)
      } else if (accepted.length < availableSlots) {
        accepted.push({
          id: `${Date.now()}-${Math.random()}`,
          file,
          url: URL.createObjectURL(file),
        })
      } else {
        newErrors.push(`${file.name}: Maximum of ${MAX_IMAGE_COUNT} photos allowed.`)
      }
    })

    if (accepted.length > 0) {
      setFileEntries((prev) => [...prev, ...accepted])
      setErrors((prev) => ({ ...prev, images: '' }))
    }
    setFileErrors(newErrors)
  }

  const removeNewFile = (id) => {
    setFileEntries((prev) => {
      const target = prev.find((f) => f.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((f) => f.id !== id)
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')
    const validationErrors = validatePetForm(values, {
      requireImages: !isEditing,
      filesCount: fileEntries.length,
    })
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    const fd = new FormData()
    fd.append('name', values.name.trim())
    fd.append('species', values.species)
    fd.append('breed', values.breed.trim())
    fd.append('gender', values.gender)
    fd.append('city', values.city.trim())
    if (values.region.trim()) fd.append('region', values.region.trim())
    if (values.country.trim()) fd.append('country', values.country.trim())
    if (values.countryCode) fd.append('countryCode', values.countryCode)
    fd.append('ageMonths', String(Number(values.ageMonths)))
    fd.append('listingType', values.listingType)
    fd.append('description', values.description.trim())

    if (values.listingType === 'REHOMING') {
      fd.append('rehomingReason', values.rehomingReason.trim())
    }
    if (values.listingType === 'SALE') {
      fd.append('price', String(Number(values.price)))
      if (values.currency) {
        fd.append('currency', values.currency.trim().toUpperCase())
      }
    }
    fileEntries.forEach((entry) => {
      fd.append('images', entry.file)
    })

    setSubmitting(true)
    try {
      if (isEditing) {
        await api.updatePet(petId, fd)
        showToast('Listing updated and sent for approval.', 'success')
      } else {
        await api.createPet(fd)
        showToast('Listing submitted for admin review!', 'success')
      }
      navigate('/account?tab=listings')
    } catch (err) {
      // Never discard typed form data after a failed upload
      setSubmitError(err.message || 'Could not save listing. Please review and try again.')
      if (err.errors?.length > 0) {
        const mapped = {}
        err.errors.forEach((item) => {
          if (item.field) mapped[item.field] = item.message
        })
        setErrors((prev) => ({ ...prev, ...mapped }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="secondary-page">
      <div className="secondary-hero">
        <Header variant="blue" />
        <div className="secondary-hero__inner">
          <div>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => navigate('/account?tab=listings')}
              style={{ marginLeft: '-12px', marginBottom: '6px' }}
            >
              <ArrowLeftIcon size={16} />
              <span>Back to my listings</span>
            </button>
            <h1 className="secondary-title">
              {isEditing ? 'Edit' : 'List a'} <em>{isEditing ? 'listing' : 'pet'}</em>
            </h1>
            <p className="secondary-subtitle">
              All new and edited listings are reviewed by our team before appearing publicly.
            </p>
          </div>
        </div>
      </div>

      <main id="main-content" className="secondary-main paper-surface">
        <div className="secondary-inner" style={{ maxWidth: '820px' }}>
          {loadingListing ? (
            <div className="paper-sheet-card" aria-busy="true">
              <p style={{ color: 'var(--pn-ink-soft)' }}>Loading listing details…</p>
            </div>
          ) : loadError ? (
            <EmptyState
              species="OTHER"
              title="Cannot edit listing"
              description={loadError}
              actionLabel="Back to my listings"
              onAction={() => navigate('/account?tab=listings')}
            />
          ) : (
            <form className="paper-sheet-card" onSubmit={handleSubmit} noValidate>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="pet-name">Pet name *</label>
                  <input
                    id="pet-name"
                    type="text"
                    value={values.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder="e.g. Pip"
                  />
                  {errors.name && <span className="field-error">{errors.name}</span>}
                </div>

                <div className="field">
                  <label htmlFor="pet-listing-type">Listing type *</label>
                  <OrigamiSelect
                    id="pet-listing-type"
                    name="listingType"
                    variant="field"
                    value={values.listingType}
                    onChange={(val) => updateField('listingType', val)}
                    options={[
                      { value: 'ADOPTION', label: 'Adoption', hint: 'No fee, finding a forever home' },
                      { value: 'REHOMING', label: 'Rehoming', hint: 'Transitioning a current pet' },
                      { value: 'SALE', label: 'Marketplace (Sale)', hint: 'Listed with an asking price' },
                    ]}
                  />
                  {errors.listingType && <span className="field-error">{errors.listingType}</span>}
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="pet-species">Species *</label>
                  <OrigamiSelect
                    id="pet-species"
                    name="species"
                    variant="field"
                    value={values.species}
                    onChange={(val) => updateField('species', val)}
                    options={[
                      { value: 'DOG', label: 'Dog' },
                      { value: 'CAT', label: 'Cat' },
                      { value: 'BIRD', label: 'Bird' },
                      { value: 'OTHER', label: 'Other' },
                    ]}
                  />
                  {errors.species && <span className="field-error">{errors.species}</span>}
                </div>

                <div className="field">
                  <label htmlFor="pet-breed">Breed *</label>
                  <input
                    id="pet-breed"
                    type="text"
                    value={values.breed}
                    onChange={(e) => updateField('breed', e.target.value)}
                    placeholder="e.g. Whippet mix"
                  />
                  {errors.breed && <span className="field-error">{errors.breed}</span>}
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="pet-gender">Gender *</label>
                  <OrigamiSelect
                    id="pet-gender"
                    name="gender"
                    variant="field"
                    value={values.gender}
                    onChange={(val) => updateField('gender', val)}
                    options={[
                      { value: 'FEMALE', label: 'Female' },
                      { value: 'MALE', label: 'Male' },
                    ]}
                  />
                  {errors.gender && <span className="field-error">{errors.gender}</span>}
                </div>

                <div className="field">
                  <label htmlFor="pet-age">Age (months) *</label>
                  <input
                    id="pet-age"
                    type="number"
                    min="0"
                    step="1"
                    value={values.ageMonths}
                    onChange={(e) => updateField('ageMonths', e.target.value)}
                    placeholder="e.g. 24"
                  />
                  {errors.ageMonths && <span className="field-error">{errors.ageMonths}</span>}
                </div>
              </div>

              <LocationFields
                idPrefix="pet-loc"
                city={values.city}
                region={values.region}
                country={values.country}
                countryCode={values.countryCode}
                errors={errors}
                onChange={(patch) => {
                  setValues((prev) => ({ ...prev, ...patch }))
                  if ('city' in patch && errors.city) {
                    setErrors((prev) => ({ ...prev, city: '' }))
                  }
                }}
              />

              {values.listingType === 'REHOMING' && (
                <div className="field">
                  <label htmlFor="pet-rehoming-reason">Rehoming reason *</label>
                  <textarea
                    id="pet-rehoming-reason"
                    value={values.rehomingReason}
                    onChange={(e) => updateField('rehomingReason', e.target.value)}
                    placeholder="Share why you are looking for a new home."
                  />
                  {errors.rehomingReason && (
                    <span className="field-error">{errors.rehomingReason}</span>
                  )}
                </div>
              )}

              {values.listingType === 'SALE' && (
                <div className="field-row">
                  <CurrencySelect
                    id="pet-currency"
                    value={values.currency}
                    onChange={(code) => updateField('currency', code)}
                    error={errors.currency}
                  />
                  <div className="field">
                    <label htmlFor="pet-price">
                      Price{values.currency ? ` (${values.currency})` : ''} *
                    </label>
                    <input
                      id="pet-price"
                      type="number"
                      min="0"
                      step={
                        values.currency && getCurrencyFractionDigits(values.currency) === 0
                          ? '1'
                          : '0.01'
                      }
                      value={values.price}
                      onChange={(e) => updateField('price', e.target.value)}
                      placeholder="Numeric amount"
                    />
                    <span className="field-hint">
                      {values.currency
                        ? `ISO 4217 ${values.currency} selected — formatted locally with its currency code.`
                        : 'Choose the exact currency for this sale listing.'}
                    </span>
                    {errors.price && <span className="field-error">{errors.price}</span>}
                  </div>
                </div>
              )}

              <div className="field">
                <label htmlFor="pet-description">A note about your pet *</label>
                <textarea
                  id="pet-description"
                  value={values.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Share their personality, habits, and what kind of home suits them best."
                />
                {errors.description && <span className="field-error">{errors.description}</span>}
              </div>

              <div className="field">
                <span className="field-label">
                  Photos ({fileEntries.length} / {MAX_IMAGE_COUNT}){isEditing ? ' — optional to replace' : ' *'}
                </span>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files)
                    e.target.value = ''
                  }}
                />

                <div
                  role="button"
                  tabIndex={0}
                  className="upload-zone"
                  onClick={() => {
                    replaceIndexRef.current = null
                    fileInputRef.current?.click()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      replaceIndexRef.current = null
                      fileInputRef.current?.click()
                    }
                  }}
                >
                  <UploadIcon size={24} />
                  <strong>Click to upload photos</strong>
                  <span className="field-hint">
                    JPG, PNG or WEBP · Max 1 MB per photo · Up to 5 photos
                  </span>
                </div>

                {errors.images && <span className="field-error">{errors.images}</span>}
                {fileErrors.map((msg, i) => (
                  <span key={i} className="field-error" role="alert">
                    {msg}
                  </span>
                ))}

                {fileEntries.length > 0 && (
                  <div className="upload-previews">
                    {fileEntries.map((entry, idx) => (
                      <div key={entry.id} className="upload-preview">
                        <img src={entry.url} alt={`Selected photo ${idx + 1}`} />
                        <div className="upload-preview__bar">
                          <button
                            type="button"
                            className="upload-preview__btn"
                            onClick={() => {
                              replaceIndexRef.current = idx
                              fileInputRef.current?.click()
                            }}
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            className="upload-preview__btn upload-preview__btn--danger"
                            onClick={() => removeNewFile(entry.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {isEditing && fileEntries.length === 0 && existingImages.length > 0 && (
                  <>
                    <span className="field-hint" style={{ marginTop: '8px' }}>
                      Current photos (uploading new photos replaces all current ones):
                    </span>
                    <div className="upload-previews">
                      {existingImages.map((img, i) => (
                        <div key={img.fileId || i} className="upload-preview">
                          <img src={resolveMediaUrl(img.url)} alt={`Current photo ${i + 1}`} />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {submitError && (
                <p className="field-error" role="alert" style={{ marginBottom: '14px' }}>
                  {submitError}
                </p>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => navigate('/account?tab=listings')}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Saving…'
                    : isEditing
                      ? 'Save & resubmit'
                      : 'Publish for review'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
