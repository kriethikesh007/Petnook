import { useFocusTrap } from '../../hooks/useFocusTrap'
import { PetImage } from '../PetImage'
import { CloseIcon } from '../Icons'
import { formatDate, formatListingPrice, getSpeciesLabel } from '../../utils/format'
import { formatLocation } from '../../utils/international'

/**
 * Read-only administrative drawer for monitoring adoption & sale-interest applications.
 * Masks contact details and preserves the listing owner's approval workflow.
 */
export function ApplicationDetailsDrawer({ application, onClose }) {
  const drawerRef = useFocusTrap({
    open: Boolean(application),
    onEscape: onClose,
  })

  if (!application) return null

  const pet = application.pet || {}
  const applicant = application.applicant || {}
  const owner = pet.owner || {}

  return (
    <div
      className="adm-drawer-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <aside
        ref={drawerRef}
        className="adm-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-drawer-title"
        tabIndex={-1}
        style={{ width: 'min(100vw, 520px)' }}
      >
        <div className="adm-drawer__head">
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2
                id="app-drawer-title"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '1.55rem',
                  fontWeight: 600,
                  color: 'var(--adm-burgundy)',
                }}
              >
                {pet.name || 'Application details'}
              </h2>
              <span
                className={`status-chip status-chip--${(application.status || 'pending').toLowerCase()}`}
              >
                {application.status}
              </span>
            </div>
            <p className="adm-cell-sub">
              {application.applicationType === 'SALE_INTEREST' ? 'Sale interest' : 'Adoption'} · Submitted{' '}
              {formatDate(application.createdAt)}
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close application details"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="adm-drawer__body">
          {pet.images?.[0]?.url && (
            <PetImage
              src={pet.images[0].url}
              alt={pet.name || 'Pet listing'}
              species={pet.species}
              breed={pet.breed}
              fit="contain"
              aspectRatio="16 / 10"
            />
          )}

          <dl className="adm-kv-grid">
            <div className="adm-kv">
              <dt>Applicant</dt>
              <dd>{applicant.name || 'Unknown'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Applicant location</dt>
              <dd>{formatLocation(applicant) || applicant.city || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Contact phone (masked)</dt>
              <dd>{application.contactPhoneMasked || 'Hidden'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Listing owner</dt>
              <dd>{owner.name || 'Unknown'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Pet</dt>
              <dd>
                {pet.name || '—'} {pet.species ? `(${getSpeciesLabel(pet.species)})` : ''}
              </dd>
            </div>
            <div className="adm-kv">
              <dt>Listing status</dt>
              <dd>{pet.status || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Housing type</dt>
              <dd>{application.housingType || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Other pets at home</dt>
              <dd>{application.hasOtherPets ? 'Yes' : 'No'}</dd>
            </div>
          </dl>

          {pet.listingType === 'SALE' && (
            <div className="adm-panel" style={{ padding: '14px 16px' }}>
              <span className="adm-cell-sub">Listing price</span>
              <p style={{ fontWeight: 600, color: 'var(--adm-burgundy)', marginTop: '2px' }}>
                {formatListingPrice(pet.price, pet.currency)}
              </p>
            </div>
          )}

          <div>
            <h3
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: 'var(--adm-muted)',
                marginBottom: '6px',
              }}
            >
              Application message
            </h3>
            <p style={{ fontSize: '0.95rem', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              {application.message || 'No message provided.'}
            </p>
          </div>

          <p className="adm-cell-sub">
            Read-only monitoring view. Application approval and rejection are managed exclusively by the listing owner.
          </p>
        </div>

        <div className="adm-drawer__footer">
          <button type="button" className="btn-secondary adm-touch-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </aside>
    </div>
  )
}
