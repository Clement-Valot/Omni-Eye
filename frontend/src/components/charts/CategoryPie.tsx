// frontend/src/components/charts/CategoryPie.tsx
//
// Camembert sans légende : nom, montant et pourcentage sont écrits dans la part
// quand ils y tiennent, sinon affichés en la touchant.
import { useEffect, useRef, useState } from 'react'
import { formatWholeCurrency } from '@/utils/format'
import { labelSpot, sectorPath, sectorsOf } from '@/utils/pie'
import type { SliceColor } from './categoryColors'
import type { Slice } from './series'

const MAX_SIZE = 620
const CHAR_WIDTH = 7.6 // majorant pour du texte de 13 px semi-gras
const LINE_HEIGHT = 18

export function SliceKey({ color }: { color: SliceColor }) {
  return <span aria-hidden className="h-3 w-3 shrink-0 rounded-sm" style={{ background: color.fill }} />
}

const percent = (value: number, total: number): string => {
  const pct = (value / total) * 100
  return pct < 1 ? '< 1 %' : `${Math.round(pct)} %`
}

export interface PieSlice extends Slice {
  note?: string // précision affichée avec le détail
  count?: string // écrit dans la part, sous le montant, à la place du pourcentage
}

interface CategoryPieProps {
  slices: PieSlice[]
  currency: string
  selected: string | null
  onSelect: (name: string | null) => void
  hint?: string
}

export function CategoryPie({ slices, currency, selected, onSelect, hint = 'Touche une part pour voir ses opérations.' }: CategoryPieProps) {
  const frame = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(0)

  // Taille réelle en pixels : le texte garde la même taille sur tous les écrans.
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setSize(Math.min(MAX_SIZE, Math.floor(entry.contentRect.width))))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const total = slices.reduce((sum, { value }) => sum + value, 0)
  const sectors = sectorsOf(slices.map(({ value }) => value))
  const radius = size / 2 - 4
  const detail = slices.find(({ name }) => name === selected)
  const toggle = (name: string): void => onSelect(selected === name ? null : name)

  return (
    <div ref={frame} className="pie-chart w-full">
      <div className="mx-auto aspect-square w-full" style={{ maxWidth: MAX_SIZE }}>
        {size > 0 && (
          <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="block">
            {slices.map(({ name, value, color, count }, index) => {
              const amount = formatWholeCurrency(value, currency)
              const lines = count ? [name, amount, count] : [name, `${amount} · ${percent(value, total)}`]
              const width = Math.max(...lines.map(({ length }) => length)) * CHAR_WIDTH
              const spot = labelSpot(sectors[index], radius, width, lines.length * LINE_HEIGHT)
              return (
                <g
                  key={name}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === name}
                  aria-label={`${name} : ${lines.slice(1).join(' · ')}`}
                  className={`pie-slice ${selected !== null && selected !== name ? 'opacity-40' : ''}`}
                  onClick={() => toggle(name)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    toggle(name)
                  }}
                >
                  <path d={sectorPath(sectors[index], radius)} style={{ fill: color.fill }} />
                  {spot && (
                    <text x={spot[0]} y={spot[1]} textAnchor="middle" style={{ fill: color.ink, stroke: color.fill }}>
                      {lines.map((line, row) => (
                        <tspan key={row} x={spot[0]} dy={row === 0 ? `${1.05 - lines.length * 0.65}em` : '1.3em'} className={row === 0 ? 'font-semibold' : undefined}>
                          {line}
                        </tspan>
                      ))}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
      </div>
      <div aria-live="polite" className="mt-3 flex min-h-11 items-center justify-center text-center text-sm text-gray-600">
        {detail ? (
          <p className="flex flex-wrap items-center justify-center gap-x-2">
            <SliceKey color={detail.color} />
            <span className="font-semibold text-gray-900">{detail.name}</span>
            <span className="tabular-nums text-gray-900">
              {formatWholeCurrency(detail.value, currency)} · {percent(detail.value, total)}
            </span>
            {detail.count && <span>{detail.count}</span>}
            {detail.note && <span>{detail.note}</span>}
          </p>
        ) : (
          <p>{hint}</p>
        )}
      </div>
    </div>
  )
}
