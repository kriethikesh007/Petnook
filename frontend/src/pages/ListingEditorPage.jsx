import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { EmptyState } from '../components/EmptyState'
import { CurrencySelect } from '../components/CurrencySelect'
import { LocationFields } from '../components/LocationFields'
import { ArrowLeftIcon, ArrowRightIcon, UploadIcon } from '../components/Icons'
import OrigamiSelect from '../components/OrigamiSelect'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import { formatAge, formatListingPrice } from '../utils/format'
import {
  formatLocation,
  getCurrencyFractionDigits,
  getCurrencySymbol,
  getDefaultCurrencyForCountry,
} from '../utils/international'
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
  regionCode: '',
  cityId: '',
  country: '',
  countryCode: '',
  ageMonths: '',
  listingType: 'ADOPTION',
  description: '',
  rehomingReason: '',
  price: '',
  currency: '',
}

const STEPS = [
  { id: 1, label: 'Pet details' },
  { id: 2, label: 'Photos' },
  { id: 3, label: 'Review' },
]

export function ListingEditorPage({ petId = null }) {
  const isEditing = Boolean(petId)
  const { isAuthenticated, loading: authLoading, user } = useAuth()
  const { navigate, fullPath, searchParams } = useRouter()
  const { showToast } = useToast()
  const requestedListingType = (searchParams.get('listingType') || '').toUpperCase()
  const validInitialType = ['ADOPTION', 'REHOMING', 'SALE'].includes(requestedListingType)
    ? requestedListingType
    : 'ADOPTION'

  const [step, setStep] = useState(1)
  const [values, setValues] = useState(() => {
    const initialCountryCode = !isEditing && user?.countryCode ? user.countryCode : ''
    const initialCurrency =
      !isEditing && validInitialType === 'SALE' && initialCountryCode
        ? getDefaultCurrencyForCountry(initialCountryCode)
        : ''
    return {
      ...INITIAL_VALUES,
      listingType: !isEditing ? validInitialType : 'ADOPTION',
      city: !isEditing && user?.city ? user.city : '',
      region: !isEditing && user?.region ? user.region : '',
      regionCode: !isEditing && user?.regionCode ? user.regionCode : '',
      cityId: !isEditing && user?.cityId ? user.cityId : '',
      country: !isEditing && user?.country ? user.country : '',
      countryCode: initialCountryCode,
      currency: initialCurrency,
    }
  })
  const [currencyOverridden, setCurrencyOverridden] = useState(false)
  const [pendingCurrencySwitch, setPendingCurrencySwitch] = useState(null) // { nextCurrency, nextCountryName }
  const [errors, setErrors] = useState({})
  const [fileEntries, setFileEntries] = useState([])
  const [fileErrors, setFileErrors] = useState([])
  const [isDragging, setIsDragging] = useState(false)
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
          regionCode: found.regionCode || '',
          cityId: found.cityId || '',
          country: found.country || '',
          countryCode: found.countryCode || '',
          ageMonths: found.ageMonths !== undefined ? String(found.ageMonths) : '',
          listingType: found.listingType || 'ADOPTION',
          description: found.description || '',
          rehomingReason: found.rehomingReason || '',
          price: found.price !== undefined ? String(found.price) : '',
          currency: found.currency || '',
        })
        if (found.currency) setCurrencyOverridden(true)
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

  useEffect(() => {
    return () => {
      fileEntries.forEach((entry) => URL.revokeObjectURL(entry.url))
    }
  }, [fileEntries])

  const updateField = (name, val) => {
    setValues((prev) => {
      const next = { ...prev, [name]: val }
      // Auto-select default currency when switching to SALE if no currency is chosen yet
      if (name === 'listingType' && val === 'SALE' && !prev.currency && prev.countryCode) {
        next.currency = getDefaultCurrencyForCountry(prev.countryCode)
      }
      return next
    })
    if (name === 'currency') {
      setCurrencyOverridden(true)
      setPendingCurrencySwitch(null)
    }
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

  const moveNewFile = (idx, dir) => {
    setFileEntries((prev) => {
      const nextIdx = idx + dir
      if (nextIdx < 0 || nextIdx >= prev.length) return prev
      const next = [...prev]
      const [item] = next.splice(idx, 1)
      next.splice(nextIdx, 0, item)
      return next
    })
  }

  const setCoverFile = (idx) => {
    if (idx <= 0) return
    setFileEntries((prev) => {
      const next = [...prev]
      const [item] = next.splice(idx, 1)
      next.unshift(item)
      return next
    })
  }

  const goToStep = (target) => {
    if (target > 1) {
      const detailErrors = validatePetForm(values, {
        requireImages: false,
        filesCount: fileEntries.length,
      })
      if (Object.keys(detailErrors).length > 0) {
        setErrors(detailErrors)
        setStep(1)
        return
      }
    }
    if (target === 3) {
      const imgErrors = validatePetForm(values, {
        requireImages: !isEditing,
        filesCount: fileEntries.length,
      })
      if (imgErrors.images) {
        setErrors(imgErrors)
        setStep(2)
        return
      }
    }
    setStep(target)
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
      setStep(validationErrors.images && Object.keys(validationErrors).length === 1 ? 2 : 1)
      return
    }

    const fd = new FormData()
    fd.append('name', values.name.trim())
    fd.append('species', values.species)
    fd.append('breed', values.breed.trim())
    fd.append('gender', values.gender)
    fd.append('city', values.city.trim())
    if (values.region.trim()) fd.append('region', values.region.trim())
    if (values.regionCode) fd.append('regionCode', values.regionCode)
    if (values.cityId) {
      fd.append('cityId', values.cityId)
      fd.append('locationId', values.cityId)
    }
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
      <Header variant="ivory" />

      <div className="editor-layout">
        {/* Sage-green illustrated sidebar (Reference 06) */}
        <aside className="editor-sidebar" aria-label="Listing progress">
          <img
            src="/assets/v5/explore-dog-bag.jpg"
            alt="Origami dog holding a coral paper heart beside a folded paper doghouse"
            className="editor-sidebar__art"
          />

          <nav className="editor-steps" aria-label="Steps">
            {STEPS.map((s) => {
              const isActive = step === s.id
              const isDone = step > s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`editor-step ${isActive ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                  aria-current={isActive ? 'step' : undefined}
                  onClick={() => goToStep(s.id)}
                >
                  <span className="editor-step__num">{isDone ? '✓' : s.id}</span>
                  <span>{s.label}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Warm ivory guided form */}
        <main id="main-content" className="editor-main paper-surface">
          <div className="editor-main__inner">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => navigate('/account?tab=listings')}
              style={{ marginLeft: '-12px', marginBottom: '6px' }}
            >
              <ArrowLeftIcon size={16} />
              <span>Back to my listings</span>
            </button>

            <h1 className="editor-title">
              {step === 1 && (isEditing ? 'Edit pet details' : 'Tell us about your pet')}
              {step === 2 && 'Add photos'}
              {step === 3 && 'Review & publish'}
            </h1>
            <p className="editor-sub">
              {step === 1 && 'Find a caring new home for your companion.'}
              {step === 2 && 'Clear photos help adopters connect — JPG, PNG or WEBP up to 1 MB each.'}
              {step === 3 && 'All new and edited listings are reviewed by our team before going live.'}
            </p>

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
              <form onSubmit={handleSubmit} noValidate>
                {step === 1 && (
                  <>
                    <div className="field-row">
                      <div className="field">
                        <label htmlFor="pet-name">Pet name *</label>
                        <input
                          id="pet-name"
                          type="text"
                          value={values.name}
                          onChange={(e) => updateField('name', e.target.value)}
                          placeholder="e.g. Milo"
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
                          placeholder="e.g. Mixed breed"
                        />
                        {errors.breed && <span className="field-error">{errors.breed}</span>}
                      </div>
                    </div>

                    <div className="field-row">
                      <div className="field">
                        <label htmlFor="pet-gender">Sex *</label>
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
                      regionCode={values.regionCode}
                      country={values.country}
                      countryCode={values.countryCode}
                      errors={errors}
                      onChange={(patch) => {
                        setValues((prev) => {
                          const next = { ...prev, ...patch }
                          if (
                            'countryCode' in patch &&
                            patch.countryCode &&
                            patch.countryCode !== prev.countryCode &&
                            prev.listingType === 'SALE'
                          ) {
                            const suggested = getDefaultCurrencyForCountry(patch.countryCode)
                            const hasPrice = String(prev.price ?? '').trim() !== ''
                            if (suggested && suggested !== prev.currency) {
                              if (hasPrice && prev.currency) {
                                // Never silently reinterpret an entered price — ask the user first
                                setPendingCurrencySwitch({
                                  nextCurrency: suggested,
                                  nextCountryName: patch.country || patch.countryCode,
                                })
                              } else if (!currencyOverridden || !prev.currency) {
                                next.currency = suggested
                                setPendingCurrencySwitch(null)
                              }
                            } else {
                              setPendingCurrencySwitch(null)
                            }
                          }
                          return next
                        })
                        if ('city' in patch && errors.city) {
                          setErrors((prev) => ({ ...prev, city: '' }))
                        }
                      }}
                    />

                    {values.listingType === 'REHOMING' && (
                      <div className="field">
                        <label htmlFor="pet-rehoming-reason">Reason for rehoming *</label>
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
                      <div>
                        <div className="field-row">
                          <CurrencySelect
                            id="pet-currency"
                            value={values.currency}
                            suggestedCountryCode={values.countryCode}
                            onChange={(code) => updateField('currency', code)}
                            error={errors.currency}
                          />
                          <div className="field">
                            <label htmlFor="pet-price">
                              Price{values.currency ? ` (${values.currency})` : ''} *
                            </label>
                            <div className="pn-price-wrap">
                              {values.currency && (
                                <span className="pn-price-wrap__symbol" aria-hidden="true">
                                  {getCurrencySymbol(values.currency)}
                                </span>
                              )}
                              <input
                                id="pet-price"
                                type="number"
                                min="0"
                                step={
                                  values.currency && getCurrencyFractionDigits(values.currency) === 0
                                    ? '1'
                                    : '0.01'
                                }
                                className={
                                  values.currency
                                    ? getCurrencySymbol(values.currency).length > 2
                                      ? 'pn-price-wrap__input pn-price-wrap__input--wide'
                                      : 'pn-price-wrap__input'
                                    : ''
                                }
                                value={values.price}
                                onChange={(e) => updateField('price', e.target.value)}
                                placeholder="Enter amount"
                              />
                            </div>
                            {errors.price && <span className="field-error">{errors.price}</span>}
                          </div>
                        </div>

                        {pendingCurrencySwitch && (
                          <div className="pn-currency-confirm" role="alert">
                            <span>
                              Country changed to <strong>{pendingCurrencySwitch.nextCountryName}</strong>.
                              Keep your existing price in <strong>{values.currency}</strong> or switch currency label to{' '}
                              <strong>{pendingCurrencySwitch.nextCurrency}</strong>? (No automatic exchange-rate conversion is performed.)
                            </span>
                            <div className="pn-currency-confirm__actions">
                              <button
                                type="button"
                                className="mp-btn mp-btn--outline mp-btn--sm"
                                onClick={() => setPendingCurrencySwitch(null)}
                              >
                                Keep {values.currency}
                              </button>
                              <button
                                type="button"
                                className="mp-btn mp-btn--primary mp-btn--sm"
                                onClick={() => {
                                  const target = pendingCurrencySwitch.nextCurrency
                                  setValues((prev) => ({ ...prev, currency: target }))
                                  setCurrencyOverridden(false)
                                  setPendingCurrencySwitch(null)
                                }}
                              >
                                Switch to {pendingCurrencySwitch.nextCurrency}
                              </button>
                            </div>
                          </div>
                        )}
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

                    <div className="modal-actions">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => goToStep(2)}
                      >
                        <span>Continue to photos</span>
                        <ArrowRightIcon size={16} />
                      </button>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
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

                      <button
                        type="button"
                        className={`upload-zone ${isDragging ? 'is-dragging' : ''}`}
                        style={{
                          width: '100%',
                          ...(isDragging
                            ? {
                                borderColor: 'var(--pn-plum)',
                                background: 'var(--pn-sage-soft)',
                              }
                            : {}),
                        }}
                        onClick={() => {
                          replaceIndexRef.current = null
                          fileInputRef.current?.click()
                        }}
                        onDragOver={(e) => {
                          e.preventDefault()
                          setIsDragging(true)
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault()
                          setIsDragging(false)
                          replaceIndexRef.current = null
                          handleFilesSelected(e.dataTransfer.files)
                        }}
                      >
                        <UploadIcon size={24} />
                        <strong>Click or drag photos here</strong>
                        <span className="field-hint">
                          JPG, PNG or WEBP · Max 1 MB per photo · Up to 5 photos
                        </span>
                      </button>

                      <div
                        style={{
                          marginTop: '10px',
                          padding: '10px 14px',
                          borderRadius: '12px',
                          background: 'var(--pn-sage-soft)',
                          color: 'var(--pn-ink-soft)',
                          fontSize: '0.84rem',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px 18px',
                        }}
                      >
                        <span>• Use natural light when possible.</span>
                        <span>• Keep your pet’s face clearly visible.</span>
                        <span>• Add photos from different angles.</span>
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
                              {idx === 0 && (
                                <span
                                  style={{
                                    position: 'absolute',
                                    top: 6,
                                    left: 6,
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    background: 'var(--pn-plum)',
                                    color: 'var(--pn-ivory)',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  Cover
                                </span>
                              )}
                              <div className="upload-preview__bar" style={{ flexWrap: 'wrap' }}>
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    className="upload-preview__btn"
                                    onClick={() => setCoverFile(idx)}
                                    title="Make cover photo"
                                  >
                                    Cover
                                  </button>
                                )}
                                {fileEntries.length > 1 && (
                                  <span style={{ display: 'inline-flex', gap: '4px' }}>
                                    <button
                                      type="button"
                                      className="upload-preview__btn"
                                      disabled={idx === 0}
                                      aria-label={`Move photo ${idx + 1} left`}
                                      onClick={() => moveNewFile(idx, -1)}
                                    >
                                      ←
                                    </button>
                                    <button
                                      type="button"
                                      className="upload-preview__btn"
                                      disabled={idx === fileEntries.length - 1}
                                      aria-label={`Move photo ${idx + 1} right`}
                                      onClick={() => moveNewFile(idx, 1)}
                                    >
                                      →
                                    </button>
                                  </span>
                                )}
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

                    <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
                      <button type="button" className="btn-secondary" onClick={() => setStep(1)}>
                        <ArrowLeftIcon size={16} />
                        <span>Back</span>
                      </button>
                      <button type="button" className="btn-primary" onClick={() => goToStep(3)}>
                        <span>Continue to review</span>
                        <ArrowRightIcon size={16} />
                      </button>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <dl className="editor-review-grid">
                      <div className="editor-review-item">
                        <dt>Pet name</dt>
                        <dd>{values.name}</dd>
                      </div>
                      <div className="editor-review-item">
                        <dt>Listing type</dt>
                        <dd>{values.listingType}</dd>
                      </div>
                      <div className="editor-review-item">
                        <dt>Species &amp; breed</dt>
                        <dd>{values.species} · {values.breed}</dd>
                      </div>
                      <div className="editor-review-item">
                        <dt>Sex &amp; age</dt>
                        <dd>{values.gender} · {formatAge(values.ageMonths)}</dd>
                      </div>
                      <div className="editor-review-item">
                        <dt>Location</dt>
                        <dd>{formatLocation(values) || values.city}</dd>
                      </div>
                      {values.listingType === 'SALE' && (
                        <div className="editor-review-item">
                          <dt>Asking price</dt>
                          <dd>{formatListingPrice(values.price, values.currency)}</dd>
                        </div>
                      )}
                      <div className="editor-review-item" style={{ gridColumn: '1 / -1' }}>
                        <dt>Description</dt>
                        <dd>{values.description}</dd>
                      </div>
                    </dl>

                    {(fileEntries.length > 0 || existingImages.length > 0) && (
                      <div className="upload-previews" style={{ marginBottom: '20px' }}>
                        {fileEntries.length > 0
                          ? fileEntries.map((entry, idx) => (
                              <div key={entry.id} className="upload-preview">
                                <img src={entry.url} alt={`Preview ${idx + 1}`} />
                              </div>
                            ))
                          : existingImages.map((img, idx) => (
                              <div key={img.fileId || idx} className="upload-preview">
                                <img src={resolveMediaUrl(img.url)} alt={`Current ${idx + 1}`} />
                              </div>
                            ))}
                      </div>
                    )}

                    {submitError && (
                      <p className="field-error" role="alert" style={{ marginBottom: '14px' }}>
                        {submitError}
                      </p>
                    )}

                    <div className="modal-actions" style={{ justifyContent: 'space-between' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setStep(2)}
                        disabled={submitting}
                      >
                        <ArrowLeftIcon size={16} />
                        <span>Back</span>
                      </button>
                      <button type="submit" className="btn-primary" disabled={submitting}>
                        {submitting
                          ? 'Saving…'
                          : isEditing
                            ? 'Save & resubmit'
                            : 'Publish for review'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
