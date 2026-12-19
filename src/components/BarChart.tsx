// Single-series bar chart in SVG. One hue, thin bars with rounded data-ends,
// recessive baseline, tap/hover a bar for its value, and a table view for screen readers.
import { useId, useState } from 'react'
import type { Bucket } from '../utils/stats'
import { cx } from '../utils/util'

export function BarChart({
  data, unit, format = (v) => String(v), height = 150, labelEvery = 1, color = 'var(--chart)', title,
}: {
  data: Bucket[]
  unit: string
  format?: (v: number) => string
  height?: number
  labelEvery?: number
  color?: string
  title: string
}) {
  const [sel, setSel] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const id = useId()
  const max = Math.max(1, ...data.map((d) => d.value))
  const n = data.length
  const W = 100 / n
  const plotH = height - 22
  const total = data.reduce((s, d) => s + d.value, 0)
  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0)
  const shown = sel ?? (total ? peak : null)
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{title}</figcaption>
      <div className="mb-1 flex min-h-5 items-baseline justify-between gap-2 text-xs text-muted" aria-live="polite">
        <span>
          {shown !== null ? (
            <>
              <span className="font-semibold text-ink">{format(data[shown].value)}</span> {data[shown].value === 1 ? unit.replace(/s$/, '') : unit} · {data[shown].label}
              {sel === null && ' (highest)'}
            </>
          ) : (
            'No activity yet in this period'
          )}
        </span>
        <button type="button" onClick={() => setTable((t) => !t)} className="min-h-8 rounded-lg px-2 font-medium text-accent-strong underline-offset-2 active:bg-surface-2" aria-expanded={table} aria-controls={id}>
          {table ? 'Chart' : 'Table'}
        </button>
      </div>
      {table ? (
        <div id={id} className="max-h-60 overflow-y-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Period</th>
                <th className="px-3 py-2 text-right font-medium capitalize">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.key} className="border-t border-line/60">
                  <td className="px-3 py-1.5">{d.label}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{format(d.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg id={id} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}`}>
          <line x1="0" x2="100" y1={plotH + 0.5} y2={plotH + 0.5} stroke="var(--c-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {data.map((d, i) => {
            const h = d.value ? Math.max(3, (d.value / max) * (plotH - 6)) : 0
            const x = i * W
            const gap = Math.min(W * 0.28, 2.2)
            return (
              <g key={d.key}>
                {h > 0 && (
                  <path
                    d={roundedTop(x + gap / 2, plotH - h, W - gap, h, Math.min(1.4, (W - gap) / 2))}
                    fill={color}
                    opacity={sel === null || sel === i ? 1 : 0.45}
                  />
                )}
                <rect
                  x={x}
                  y={0}
                  width={W}
                  height={height}
                  fill="transparent"
                  onClick={() => setSel(sel === i ? null : i)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(i)}
                  onPointerLeave={(e) => e.pointerType === 'mouse' && setSel(null)}
                />
              </g>
            )
          })}
        </svg>
      )}
      {!table && (
        <div className="relative mt-0.5 h-4 text-[0.625rem] text-muted" aria-hidden="true">
          {data.map((d, i) =>
            i % labelEvery === 0 || i === n - 1 ? (
              <span key={d.key} className={cx('absolute -translate-x-1/2 whitespace-nowrap', sel === i && 'font-semibold text-ink')} style={{ left: `${(i + 0.5) * W}%` }}>
                {i % labelEvery === 0 || n - 1 - i >= labelEvery / 2 ? d.label : ''}
              </span>
            ) : null,
          )}
        </div>
      )}
    </figure>
  )
}

/** Bar path with rounded top corners, anchored square to the baseline. Radius is in viewBox units (x). */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const ry = Math.min(r * 3, h / 2)
  return `M${x},${y + h} L${x},${y + ry} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + ry} L${x + w},${y + h} Z`
}
