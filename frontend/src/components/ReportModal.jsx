import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { CloseIcon } from './Icons'

export function ReportModal({ pet, onClose, onSuccess }) {
  const [reason, setReason] = useState('')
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
    if (!reason.trim()) {
      setError('Please enter a reason for reporting this listing.')
      return
    }
    setSubmitting(true)
    try {
      await api.reportPet(pet._id, reason.trim())
      onSuccess()
    } catch (err) {
      setError(err.message || 'Could not submit report. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal-panel paper-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '480px' }}
      >
        <div className="modal-header">
          <h2 id="report-modal-title" className="modal-title" style={{ fontSize: '1.6rem' }}>
            Report {pet.name}
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report form"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="report-reason">Why are you reporting this listing?</label>
            <textarea
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe the issue so our moderation team can review it."
              required
            />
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
            <button type="submit" className="btn-danger" disabled={submitting}>
              {submitting ? 'Sending…' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
