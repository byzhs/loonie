import { useState, type MouseEvent } from 'react'
import { formatDate, money, parseDate } from '@/lib/format'
import type { HistoryPoint } from '@/lib/investments'

const W = 600
const H = 150

/**
 * Line chart of what an investment is worth vs. how much you put in.
 * Hover to see the numbers for each date.
 */
export function GrowthChart({ points }: { points: HistoryPoint[] }) {
  const [hover, setHover] = useState<number | null>(null)

  if (points.length < 2) {
    return <p className="subtle chart-empty">The growth chart appears once you've updated the value on two different days.</p>
  }

  const times = points.map((p) => parseDate(p.date).getTime())
  const t0 = times[0]
  const span = Math.max(times[times.length - 1] - t0, 1)
  const all = points.flatMap((p) => [p.value, p.invested])
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max((hi - lo) * 0.12, hi * 0.02, 1)
  const min = Math.max(0, lo - pad)
  const max = hi + pad
  const x = (i: number) => ((times[i] - t0) / span) * W
  const y = (v: number) => H - ((v - min) / (max - min)) * H
  const line = (key: 'value' | 'invested') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p[key])}`).join(' ')

  function onMove(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    let nearest = 0
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(nearest) - px)) nearest = i
    })
    setHover(nearest)
  }

  const h = hover !== null ? points[hover] : null

  return (
    <div className="growth">
      <div className="growth-legend subtle">
        <span>
          <i className="swatch-solid" /> Value
        </span>
        <span>
          <i className="swatch-dashed" /> Put in
        </span>
      </div>
      <div className="growth-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Value and amount put in over time">
          <path d={line('invested')} className="growth-invested" vectorEffect="non-scaling-stroke" />
          <path d={line('value')} className="growth-value" vectorEffect="non-scaling-stroke" />
        </svg>
        {h && hover !== null && (
          <>
            <div className="growth-crosshair" style={{ left: `${(x(hover) / W) * 100}%` }} />
            <div className="growth-dot" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.value) / H) * 100}%` }} />
            <div
              className={`growth-tooltip ${x(hover) / W > 0.6 ? 'left' : ''}`}
              style={{ left: `${(x(hover) / W) * 100}%` }}
            >
              <strong>{formatDate(h.date)}</strong>
              <span>Value {money(h.value)}</span>
              <span>Put in {money(h.invested)}</span>
              <span className={h.value >= h.invested ? 'positive' : 'negative'}>
                {h.value >= h.invested ? '+' : '−'}
                {money(Math.abs(h.value - h.invested))}
              </span>
            </div>
          </>
        )}
      </div>
      <div className="growth-axis subtle">
        <span>{formatDate(points[0].date)}</span>
        <span>{formatDate(points[points.length - 1].date)}</span>
      </div>
    </div>
  )
}
