/**
 * Clean SVG donut chart for exact server-reported listing status distribution.
 */
export function DistributionChart({ counts = {}, loading = false }) {
  const segments = [
    { key: 'approved', label: 'Approved', value: Number(counts.approved) || 0, color: '#28754B' },
    { key: 'pending', label: 'Pending', value: Number(counts.pending) || 0, color: '#946000' },
    { key: 'rejected', label: 'Rejected', value: Number(counts.rejected) || 0, color: '#B42332' },
    { key: 'closed', label: 'Closed', value: Number(counts.closed) || 0, color: '#5F6F82' },
    { key: 'removed', label: 'Removed', value: Number(counts.removed) || 0, color: '#9A8B90' },
  ]

  const total = segments.reduce((sum, s) => sum + s.value, 0)
  const radius = 58
  const circumference = 2 * Math.PI * radius
  const computedArcs = segments.reduce(
    (acc, seg) => {
      const length = total > 0 ? (seg.value / total) * circumference : 0
      acc.items.push({ ...seg, length, start: acc.cursor })
      acc.cursor += length
      return acc
    },
    { cursor: 0, items: [] },
  ).items

  return (
    <section className="adm-panel" aria-label="Listing status distribution">
      <div className="adm-panel__head">
        <div>
          <h2 className="adm-panel__title">Listing statuses</h2>
          <p className="adm-panel__sub">Exact counts across moderation queues</p>
        </div>
      </div>

      {loading ? (
        <div className="skeleton-media" style={{ height: '180px', borderRadius: '14px' }} />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
          <svg
            width="150"
            height="150"
            viewBox="0 0 150 150"
            role="img"
            aria-label={`Total ${total} listings across statuses`}
            style={{ flexShrink: 0 }}
          >
            <circle cx="75" cy="75" r={radius} fill="none" stroke="#EFE8DD" strokeWidth="18" />
            {computedArcs.map((seg) => {
              if (seg.value === 0) return null
              const dashArray = `${seg.length} ${circumference - seg.length}`
              const dashOffset = -seg.start
              return (
                <circle
                  key={seg.key}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="18"
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 75 75)"
                />
              )
            })}
            <text
              x="75"
              y="72"
              textAnchor="middle"
              fontFamily="var(--font-display)"
              fontSize="28"
              fontWeight="600"
              fill="#5B1026"
            >
              {total}
            </text>
            <text x="75" y="92" textAnchor="middle" fontSize="11" fill="#75656B">
              total
            </text>
          </svg>

          <div style={{ flex: 1, minWidth: '150px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0
              return (
                <div
                  key={seg.key}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', fontSize: '0.9rem' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: seg.color,
                        flexShrink: 0,
                      }}
                    />
                    <span>{seg.label}</span>
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                    {seg.value}{' '}
                    <span style={{ color: 'var(--adm-muted)', fontWeight: 400 }}>({pct}%)</span>
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
