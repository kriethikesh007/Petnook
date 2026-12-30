import { useFocusTrap } from '../../hooks/useFocusTrap'
import { CloseIcon } from '../Icons'
import { formatDate } from '../../utils/format'

export function UserDetailsDrawer({ user, currentAdminId, busy = false, onClose, onToggleBlock }) {
  const drawerRef = useFocusTrap({
    open: Boolean(user),
    onEscape: () => {
      if (!busy) onClose()
    },
  })

  if (!user) return null

  const isSelf = String(user._id) === String(currentAdminId)
  const isProtectedAdmin = user.role === 'ADMIN'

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
        aria-labelledby="user-drawer-title"
        tabIndex={-1}
        style={{ width: 'min(100vw, 480px)' }}
      >
        <div className="adm-drawer__head">
          <div>
            <h2
              id="user-drawer-title"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.55rem',
                fontWeight: 600,
                color: 'var(--adm-burgundy)',
              }}
            >
              {user.name}
            </h2>
            <p className="adm-cell-sub">{user.email}</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close user details">
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="adm-drawer__body">
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className={`status-chip ${user.role === 'ADMIN' ? 'status-chip--pending' : 'status-chip--closed'}`}>
              {user.role}
            </span>
            <span className={`status-chip ${user.isBlocked ? 'status-chip--rejected' : 'status-chip--approved'}`}>
              {user.isBlocked ? 'Blocked' : 'Active'}
            </span>
          </div>

          <dl className="adm-kv-grid">
            <div className="adm-kv">
              <dt>City</dt>
              <dd>{user.city || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Phone</dt>
              <dd>{user.phone || '—'}</dd>
            </div>
            <div className="adm-kv">
              <dt>Joined</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div className="adm-kv">
              <dt>Last updated</dt>
              <dd>{formatDate(user.updatedAt)}</dd>
            </div>
          </dl>

          {isProtectedAdmin && (
            <p className="adm-cell-sub">
              Administrator accounts are protected from blocking through this panel.
            </p>
          )}
        </div>

        {!isProtectedAdmin && !isSelf && (
          <div className="adm-drawer__footer">
            <button
              type="button"
              className={`${user.isBlocked ? 'btn-primary' : 'btn-danger'} adm-touch-btn`}
              disabled={busy}
              onClick={() => onToggleBlock(user)}
            >
              {user.isBlocked ? 'Unblock account' : 'Block account'}
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
