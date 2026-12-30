import { useState } from 'react'
import { useFocusTrap } from '../../hooks/useFocusTrap'
import { PetImage } from '../PetImage'
import { Lightbox } from '../Lightbox'
import { CheckCircleIcon, CloseIcon, ExpandIcon, XCircleIcon } from '../Icons'
import {
  formatAge,
  formatDate,
  formatGender,
  formatListingPrice,
  getSpeciesLabel,
} from '../../utils/format'
import { formatLocation } from '../../utils/international'
import { resolveMediaUrl } from '../../services/api'

const REJECT_TEMPLATES = [
  'Incorrect or misleading image.',
  'Incomplete pet information.',
  'Duplicate listing.',
  'Inappropriate content.',
]

export function ListingReviewDrawer({
  pet,
  busy = false,
  onClose,
  onApprove,
  onReject,
  onRemove,
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  const drawerRef = useFocusTrap({
    open: Boolean(pet),
    paused: lightboxOpen || rejectOpen,
    onEscape: () => {
      if (!busy) onClose()
    },
  })

  const rejectRef = useFocusTrap({
    open: rejectOpen,
    onEscape: () => {
      if (!busy) setRejectOpen(false)
    },
    lockScroll: false,
  })

  if (!pet) return null

  const images = Array.isArray(pet.images) ? pet.images : []
  const currentImg = images[activeIndex] || null

  const handleRejectSubmit = (e) => {
    e.preventDefault()
    const trimmed = rejectReason.trim()
    if (trimmed.length < 5 || trimmed.length > 500) {
      setRejectError('Reason must contain 5 to 500 characters.')
      return
    }
    setRejectError('')
    onReject(pet, trimmed)
  }

  return (
    <div
      className="adm-drawer-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <aside
        ref={drawerRef}
        className="adm-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-drawer-title"
        tabIndex={-1}
      >
        <div className="adm-drawer__head">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2
                id="review-drawer-title"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.6rem',
                  fontWeight: 600,
                  color: 'var(--adm-burgundy)',
                }}
              >
                {pet.name}
              </h2>
              <span className={`status-chip status-chip--${(pet.status || 'pending').toLowerCase()}`}>
                {pet.status}
              </span>
            </div>
            <p className="adm-cell-sub">
              Submitted {formatDate(pet.createdAt)} · {pet.listingType}
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label="Close review drawer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="adm-drawer__body">
          {/* Gallery */}
          <div style={{ position: 'relative' }}>
            <PetImage
              src={currentImg?.url || ''}
              alt={`${pet.name} photo ${activeIndex + 1}`}
              species={pet.species}
              breed={pet.breed}
              fit="contain"
              aspectRatio="4 / 3"
            />
            {images.length > 0 && (
              <button
                type="button"
                className="profile-gallery__expand"
                onClick={() => setLightboxOpen(true)}
                aria-label="Open full-size image viewer"
              >
                <ExpandIcon size={16} />
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '8px' }}>
              {images.map((img, i) => (
                <button
                  key={img.fileId || i}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  aria-label={`View photo ${i + 1}`}
                  aria-pressed={i === activeIndex}
                  style={{
                    border: i === activeIndex ? '2px solid var(--adm-burgundy)' : '2px solid transparent',
                    borderRadius: '10px',
                    padding: 0,
                    overflow: 'hidden',
                    aspectRatio: '1 / 1',
                    background: 'var(--adm-bg)',
                  }}
                >
                  <img src={resolveMediaUrl(img.url)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}

          {/* Specs */}
          <dl className="adm-kv-grid">
            <div className="adm-kv">
              <dt>Species</dt>
              <dd>{getSpeciesLabel(pet.species)}</dd>
            </div>
            <div className="adm-kv">
              <dt>Breed</dt>
              <dd>{pet.breed || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Gender / Age</dt>
              <dd>
                {[formatGender(pet.gender), formatAge(pet.ageMonths)].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
            <div className="adm-kv">
              <dt>Location</dt>
              <dd>{formatLocation(pet) || pet.city || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Owner</dt>
              <dd>{pet.owner?.name || 'Unknown'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Owner Email</dt>
              <dd style={{ wordBreak: 'break-word' }}>{pet.owner?.email || '—'}</dd>
            </div>
          </dl>

          {pet.listingType === 'SALE' && (
            <div className="adm-panel" style={{ padding: '14px 16px' }}>
              <span className="adm-cell-sub">Listed price</span>
              <p style={{ fontWeight: 600, color: 'var(--adm-burgundy)', marginTop: '2px' }}>
                {formatListingPrice(pet.price, pet.currency)}
              </p>
            </div>
          )}

          {pet.listingType === 'REHOMING' && pet.rehomingReason && (
            <div className="adm-panel" style={{ padding: '14px 16px' }}>
              <span className="adm-cell-sub">Rehoming reason</span>
              <p style={{ marginTop: '4px', fontSize: '0.94rem' }}>{pet.rehomingReason}</p>
            </div>
          )}

          {pet.rejectionReason && (
            <div
              className="adm-panel"
              style={{ padding: '14px 16px', background: 'var(--adm-danger-bg)', borderColor: '#f3c6cc' }}
            >
              <span className="adm-cell-sub" style={{ color: 'var(--adm-danger)' }}>
                Previous rejection reason
              </span>
              <p style={{ marginTop: '4px', fontSize: '0.94rem', color: 'var(--adm-danger)' }}>
                {pet.rejectionReason}
              </p>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: '0.82rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--adm-muted)', marginBottom: '6px' }}>
              Owner description
            </h3>
            <p style={{ fontSize: '0.96rem', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              {pet.description}
            </p>
          </div>
        </div>

        <div className="adm-drawer__footer adm-review-footer">
          {pet.status === 'PENDING' && (
            <div className="adm-review-footer__primary">
              <button
                type="button"
                className="btn-secondary adm-touch-btn"
                disabled={busy}
                onClick={() => setRejectOpen(true)}
              >
                <XCircleIcon size={16} />
                <span>Reject</span>
              </button>
              <button
                type="button"
                className="btn-primary adm-touch-btn"
                disabled={busy}
                onClick={() => onApprove(pet)}
              >
                <CheckCircleIcon size={16} />
                <span>Approve</span>
              </button>
            </div>
          )}
          {pet.status !== 'REMOVED' && (
            <button
              type="button"
              className="btn-ghost adm-review-footer__remove adm-touch-btn"
              disabled={busy}
              onClick={() => onRemove(pet)}
            >
              Remove listing
            </button>
          )}
        </div>
      </aside>

      {lightboxOpen && images.length > 0 && (
        <Lightbox
          images={images}
          index={activeIndex}
          altPrefix={pet.name}
          onClose={() => setLightboxOpen(false)}
          onChangeIndex={setActiveIndex}
        />
      )}

      {rejectOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setRejectOpen(false)
          }}
          style={{ zIndex: 1100 }}
        >
          <div
            ref={rejectRef}
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-modal-title"
            tabIndex={-1}
          >
            <div className="modal-header">
              <h2 id="reject-modal-title" className="modal-title" style={{ fontSize: '1.5rem' }}>
                Reject {pet.name}
              </h2>
              <button type="button" className="modal-close" onClick={() => setRejectOpen(false)} aria-label="Close rejection dialog">
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="adm-template-chips" role="group" aria-label="Rejection reason templates">
              {REJECT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  className={`adm-chip-btn ${rejectReason === tpl ? 'is-active' : ''}`}
                  onClick={() => {
                    setRejectReason(tpl)
                    setRejectError('')
                  }}
                >
                  {tpl}
                </button>
              ))}
            </div>

            <form onSubmit={handleRejectSubmit}>
              <div className="field">
                <label htmlFor="drawer-reject-reason">Explanation (5–500 characters)</label>
                <textarea
                  id="drawer-reject-reason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide a clear reason so the owner can improve and resubmit."
                  required
                />
                {rejectError && <span className="field-error">{rejectError}</span>}
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setRejectOpen(false)} disabled={busy}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger" disabled={busy}>
                  {busy ? 'Rejecting…' : 'Confirm rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
