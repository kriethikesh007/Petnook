import { useFocusTrap } from '../../hooks/useFocusTrap'
import { PetImage } from '../PetImage'
import { CloseIcon } from '../Icons'
import { formatDate } from '../../utils/format'

export function ReportReviewPanel({ pet, busy = false, onClose, onDismiss, onRemove }) {
  const drawerRef = useFocusTrap({
    open: Boolean(pet),
    onEscape: () => {
      if (!busy) onClose()
    },
  })

  if (!pet) return null
  const reports = Array.isArray(pet.reports) ? pet.reports : []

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
        aria-labelledby="report-drawer-title"
        tabIndex={-1}
      >
        <div className="adm-drawer__head">
          <div>
            <h2
              id="report-drawer-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.55rem',
                fontWeight: 600,
                color: 'var(--adm-burgundy)',
              }}
            >
              Reports for {pet.name}
            </h2>
            <p className="adm-cell-sub">
              {reports.length} open {reports.length === 1 ? 'report' : 'reports'} · Owner:{' '}
              {pet.owner?.name || 'Unknown'}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close report panel">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="adm-drawer__body">
          <PetImage
            src={pet.images?.[0]?.url || ''}
            alt={pet.name}
            species={pet.species}
            breed={pet.breed}
            fit="contain"
            aspectRatio="16 / 10"
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {reports.map((report, idx) => (
              <div key={report._id || idx} className="adm-panel" style={{ padding: '14px 16px' }}>
                <p style={{ fontSize: '0.94rem', lineHeight: 1.5 }}>“{report.reason}”</p>
                <p className="adm-cell-sub" style={{ marginTop: '6px' }}>
                  Reported {formatDate(report.createdAt)}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="adm-drawer__footer adm-review-footer">
          <div className="adm-review-footer__primary">
            <button type="button" className="btn-secondary adm-touch-btn" disabled={busy} onClick={() => onDismiss(pet)}>
              Dismiss reports
            </button>
            <button type="button" className="btn-danger adm-touch-btn" disabled={busy} onClick={() => onRemove(pet)}>
              Remove listing
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
