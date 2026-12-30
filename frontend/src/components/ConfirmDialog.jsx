import { useFocusTrap } from '../hooks/useFocusTrap'
import { CloseIcon } from './Icons'

export function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const panelRef = useFocusTrap({
    open: true,
    onEscape: () => {
      if (!busy) onCancel()
    },
    lockScroll: true,
  })

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
      style={{ zIndex: 1200 }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        tabIndex={-1}
        style={{ maxWidth: '440px' }}
      >
        <div className="modal-header">
          <h2 id="confirm-dialog-title" className="modal-title" style={{ fontSize: '1.5rem' }}>
            {title}
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close dialog"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <p style={{ color: 'var(--pn-ink-soft)', lineHeight: 1.55 }}>{description}</p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={destructive ? 'btn-danger' : 'btn-primary'}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
