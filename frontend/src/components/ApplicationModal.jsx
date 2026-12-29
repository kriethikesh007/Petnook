import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { validatePhone10 } from '../utils/validation'
import { CloseIcon } from './Icons'

export function ApplicationModal({ pet, onClose, onSuccess }) {
  const { user } = useAuth()
  const [message, setMessage] = useState('')
  const [housingType, setHousingType] = useState('')
  const [contactPhone, setContactPhone] = useState(user?.phone || '')
  const [hasOtherPets, setHasOtherPets] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [submitting, onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (message.trim().length < 3) {
      setError('Please write a short message (at least 3 characters).')
      return
    }
    if (housingType.trim().length < 3) {
      setError('Please describe your housing type (at least 3 characters).')
      return
    }
    if (!validatePhone10(contactPhone)) {
      setError('Please enter a valid 10-digit contact phone number.')
      return
    }

    setSubmitting(true)
    try {
      await api.createApplication(pet._id, {
        message: message.trim(),
        housingType: housingType.trim(),
        contactPhone: contactPhone.trim(),
        hasOtherPets: Boolean(hasOtherPets),
      })
      onSuccess()
    } catch (err) {
      setError(err.message || 'Could not submit application. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const title =
    pet.listingType === 'SALE'
      ? `Inquire about ${pet.name}`
      : `Apply for ${pet.name}`

  return (
    <div className="modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal-panel paper-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="app-modal-title" className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close application form"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="app-message">Introduce yourself</label>
            <textarea
              id="app-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Share a little about your home and why you’d love to welcome ${pet.name}.`}
              required
              minLength={3}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="app-housing">Housing type</label>
              <input
                id="app-housing"
                type="text"
                value={housingType}
                onChange={(e) => setHousingType(e.target.value)}
                placeholder="e.g. Apartment, House with yard"
                required
                minLength={3}
              />
            </div>

            <div className="field">
              <label htmlFor="app-phone">Contact phone (10 digits)</label>
              <input
                id="app-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit phone"
                required
              />
            </div>
          </div>

          <div className="field">
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={hasOtherPets}
                onChange={(e) => setHasOtherPets(e.target.checked)}
                style={{ width: '18px', height: '18px', accentColor: 'var(--pn-burgundy)' }}
              />
              <span>I currently have other pets at home</span>
            </label>
          </div>

          {error && (
            <p className="field-error" role="alert" style={{ marginBottom: '12px' }}>
              {error}
            </p>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
