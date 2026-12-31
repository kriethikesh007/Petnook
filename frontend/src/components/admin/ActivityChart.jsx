import { useMemo, useState } from 'react'

const RANGES = [
  { key: '7d', label: '7d', days: 7 },
  { key: '30d', label: '30d', days: 30 },
  { key: '90d', label: '90d', days: 90 },
  { key: 'all', label: 'All', days: null },
]

/**
 * Generates strictly unique ascending integer Y-axis tick values.
 * Never produces duplicate or fractional ticks for any non-negative max.
 *   0 -> [0, 1]
 *   1 -> [0, 1]
 *   2 -> [0, 1, 2]
 *   5 -> [0, 1, 2, 3, 4, 5]
 *  10 -> [0, 2, 4, 6, 8, 10]
 * 100 -> [0, 20, 40, 60, 80, 100]
 */
function computeIntegerTicks(rawMax) {
  const safeMax = Math.max(0, Math.ceil(Number(rawMax) || 0))
  if (safeMax <= 1) return [0, 1]
  if (safeMax <= 5) {
    return Array.from({ length: safeMax + 1 }, (_, i) => i)
  }
  const targetSteps = 5
  const roughStep = safeMax / targetSteps
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const norm = roughStep / mag
  let step
  if (norm <= 1) step = 1 * mag
  else if (norm <= 2) step = 2 * mag
  else if (norm <= 5) step = 5 * mag
  else step = 10 * mag
  step = Math.max(1, Math.round(step))

  const niceMax = Math.ceil(safeMax / step) * step
  const ticks = []
  for (let v = 0; v <= niceMax; v += step) {
    ticks.push(v)
  }
  return ticks
}

const SERIES_OPTIONS = [
  { key: 'users', label: 'Users', color: '#5B1026' },
  { key: 'listings', label: 'Listings', color: '#28754B' },
  { key: 'approvals', label: 'Approvals', color: '#946000' },
  { key: 'reports', label: 'Reports', color: '#B42332' },
]

/**
 * Hand-crafted responsive SVG area chart for genuine server-aggregated UTC activity.
 * Zero heavy charting dependencies; guaranteed unique integer Y-axis labels.
 */
export function ActivityChart({
  activityData = null,
  range = '30d',
  onRangeChange,
  loading = false,
}) {
  const [seriesKey, setSeriesKey] = useState('users')
  const [hoverIdx, setHoverIdx] = useState(null)

  const activeSeries = SERIES_OPTIONS.find((s) => s.key === seriesKey) || SERIES_OPTIONS[0]

  const buckets = useMemo(() => {
    const rawRows = Array.isArray(activityData?.[seriesKey]) ? activityData[seriesKey] : []
    const byDate = new Map()
    rawRows.forEach((row) => {
      const key = typeof row?._id === 'string' ? row._id.trim() : ''
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(Date.parse(`${key}T00:00:00Z`))) {
        byDate.set(key, (byDate.get(key) || 0) + (Number(row.count) || 0))
      }
    })

    const selected = RANGES.find((r) => r.key === range) || RANGES[1]
    const now = new Date()
    now.setUTCHours(0, 0, 0, 0)

    let start = new Date(now)
    if (selected.days) {
      start.setUTCDate(start.getUTCDate() - (selected.days - 1))
    } else {
      const keys = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b))
      if (keys.length === 0) return []
      start = new Date(`${keys[0]}T00:00:00Z`)
    }

    const totalDays = Math.max(1, Math.round((now - start) / 86400000) + 1)
    const stepDays =
      totalDays > 45 ? Math.ceil(totalDays / 10) : totalDays > 16 ? Math.ceil(totalDays / 8) : 1

    const result = []
    for (let cursor = new Date(start); cursor <= now; ) {
      let count = 0
      for (let d = 0; d < stepDays; d += 1) {
        const day = new Date(cursor)
        day.setUTCDate(day.getUTCDate() + d)
        if (day > now) break
        const isoKey = day.toISOString().slice(0, 10)
        count += byDate.get(isoKey) || 0
      }
      const label = new Intl.DateTimeFormat('en', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      }).format(cursor)
      result.push({ label, count })

      cursor = new Date(cursor)
      cursor.setUTCDate(cursor.getUTCDate() + stepDays)
    }
    return result
  }, [activityData, seriesKey, range])

  const rawMax = Math.max(0, ...buckets.map((b) => b.count))
  const yTicks = computeIntegerTicks(rawMax)
  const yMax = yTicks[yTicks.length - 1] || 1

  const width = 620
  const height = 220
  const padL = 38
  const padR = 16
  const padT = 18
  const padB = 34
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  const points = buckets.map((b, i) => {
    const x = buckets.length === 1 ? padL + plotW / 2 : padL + (i / (buckets.length - 1)) * plotW
    const y = padT + plotH - (b.count / yMax) * plotH
    return { ...b, x, y }
  })

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ')

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : ''

  const activePoint = hoverIdx !== null ? points[hoverIdx] : null

  return (
    <section className="adm-panel adm-order-chart" aria-label="Platform activity over time">
      <div className="adm-panel__head" style={{ flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 className="adm-panel__title">{activeSeries.label} activity</h2>
          <p className="adm-panel__sub">
            Server-aggregated UTC timestamps ({activityData?.timezone || 'UTC'})
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="adm-seg" role="group" aria-label="Metric series">
            {SERIES_OPTIONS.map((s) => (
              <button
                key={s.key}
                type="button"
                className={seriesKey === s.key ? 'is-active' : ''}
                aria-pressed={seriesKey === s.key}
                onClick={() => {
                  setSeriesKey(s.key)
                  setHoverIdx(null)
                }}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="adm-seg" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={range === r.key ? 'is-active' : ''}
                aria-pressed={range === r.key}
                onClick={() => {
                  onRangeChange?.(r.key)
                  setHoverIdx(null)
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="skeleton-media" style={{ height: '210px', borderRadius: '14px' }} />
      ) : points.length === 0 ? (
        <p style={{ color: 'var(--adm-muted)', padding: '36px 0', textAlign: 'center' }}>
          No recorded {activeSeries.label.toLowerCase()} timestamps in this range yet.
        </p>
      ) : (
        <div className="adm-chart-container">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="adm-chart-svg"
            role="img"
            aria-label={`${activeSeries.label} activity over time`}
          >
            <defs>
              <linearGradient id={`adm-area-grad-${activeSeries.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeSeries.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={activeSeries.color} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick) => {
              const y = padT + plotH - (tick / yMax) * plotH
              return (
                <g key={`y-${tick}`}>
                  <line
                    x1={padL}
                    x2={width - padR}
                    y1={y}
                    y2={y}
                    stroke="#EAE2D8"
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="12"
                    fontWeight="500"
                    fill="#75656B"
                  >
                    {tick}
                  </text>
                </g>
              )
            })}

            {areaPath && <path d={areaPath} fill={`url(#adm-area-grad-${activeSeries.key})`} />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={activeSeries.color}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {points.map((p, i) => {
              const showLabel =
                i === 0 ||
                i === points.length - 1 ||
                (points.length > 4 && i % Math.ceil(points.length / 3) === 0)
              return (
                <g key={`${p.label}-${i}`}>
                  {showLabel && (
                    <text
                      x={p.x}
                      y={height - 10}
                      textAnchor="middle"
                      fontSize="12"
                      fill="#75656B"
                    >
                      {p.label}
                    </text>
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoverIdx === i ? 6 : 3.5}
                    fill={hoverIdx === i ? activeSeries.color : '#FFFFFF'}
                    stroke={activeSeries.color}
                    strokeWidth="2"
                  />
                  <rect
                    x={p.x - plotW / Math.max(2, points.length * 2)}
                    y={padT}
                    width={plotW / Math.max(1, points.length)}
                    height={plotH}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    onClick={() => setHoverIdx((prev) => (prev === i ? null : i))}
                  />
                </g>
              )
            })}
          </svg>

          {activePoint && (
            <div
              role="status"
              style={{
                position: 'absolute',
                top: 6,
                right: 10,
                padding: '6px 12px',
                borderRadius: '10px',
                background: 'var(--adm-burgundy-deep)',
                color: '#fffaf4',
                fontSize: '0.8rem',
                fontWeight: 500,
                pointerEvents: 'none',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {activePoint.label}: <strong>{activePoint.count}</strong>{' '}
              {activeSeries.label.toLowerCase()}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
