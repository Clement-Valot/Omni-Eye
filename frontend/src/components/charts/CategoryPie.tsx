// frontend/src/components/charts/CategoryPie.tsx
//
// Camembert sans légende : nom, montant et pourcentage sont écrits dans la part
// quand ils y tiennent, sinon affichés en la touchant. Huit teintes validées
// (index.css) ; au-delà, les mêmes teintes sont hachurées : une couleur inventée
// se confondrait avec une autre.
import { useEffect, useId, useRef, useState } from 'react'
import { formatWholeCurrency } from '@/utils/format'
import { labelSpot, sectorPath, sectorsOf } from '@/utils/pie'
import type { Slice } from './series'

const HUES = 8
const MAX_SIZE = 620
const CHAR_WIDTH = 7.6 // majorant pour du texte de 13 px semi-gras
const LABEL_HEIGHT = 36

const hue = (slot: number): string => `var(--pie-${(slot % HUES) + 1})`
const ink = (slot: number | null): string => (slot === null ? 'rgb(var(--c-gray-900))' : `var(--pie-ink-${(slot % HUES) + 1})`)
const halo = (slot: number | null): string => (slot === null ? 'rgb(var(--c-gray-300))' : hue(slot))

export function sliceBackground(slot: number | null): string {
  if (slot === null) return 'rgb(var(--c-gray-300))'
  return slot < HUES
    ? hue(slot)
    : `repeating-linear-gradient(45deg, ${hue(slot)} 0 3px, rgb(var(--c-surface)) 3px 5px)`
}

export function SliceKey({ slot }: { slot: number | null }) {
  return <span aria-hidden className="pie-colors h-3 w-3 shrink-0 rounded-sm" style={{ background: sliceBackground(slot) }} />
}

const percent = (value: number, total: number): string => {
  const pct = (value / total) * 100
  return pct < 1 ? '< 1 %' : `${Math.round(pct)} %`
}

export interface PieSlice extends Slice {
  note?: string // précision affichée avec le détail
}

export function CategoryPie({ slices, currency }: { slices: PieSlice[]; currency: string }) {
  const frame = useRef<HTMLDivElement>(null)
  const patternId = useId()
  const [size, setSize] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)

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
  const hatched = [...new Set(slices.flatMap(({ slot }) => (slot !== null && slot >= HUES ? [slot] : [])))]
  const radius = size / 2 - 4
  const detail = slices.find(({ name }) => name === selected)
  const toggle = (name: string): void => setSelected((current) => (current === name ? null : name))

  return (
    <div ref={frame} className="pie-colors pie-chart w-full">
      <div className="mx-auto aspect-square w-full" style={{ maxWidth: MAX_SIZE }}>
        {size > 0 && (
          <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="block">
            <defs>
              {hatched.map((slot) => (
                <pattern key={slot} id={`${patternId}-${slot}`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="9" height="9" style={{ fill: hue(slot) }} />
                  <rect width="2" height="9" style={{ fill: 'rgb(var(--c-surface))' }} />
                </pattern>
              ))}
            </defs>
            {slices.map(({ name, value, slot }, index) => {
              const amount = `${formatWholeCurrency(value, currency)} · ${percent(value, total)}`
              const spot = labelSpot(sectors[index], radius, Math.max(name.length, amount.length) * CHAR_WIDTH, LABEL_HEIGHT)
              return (
                <g
                  key={name}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === name}
                  aria-label={`${name} : ${amount}`}
                  className={`pie-slice ${selected !== null && selected !== name ? 'opacity-40' : ''}`}
                  onClick={() => toggle(name)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    toggle(name)
                  }}
                >
                  <path
                    d={sectorPath(sectors[index], radius)}
                    style={{ fill: slot === null ? 'rgb(var(--c-gray-300))' : slot < HUES ? hue(slot) : `url(#${patternId}-${slot})` }}
                  />
                  {spot && (
                    <text x={spot[0]} y={spot[1]} textAnchor="middle" style={{ fill: ink(slot), stroke: halo(slot) }}>
                      <tspan x={spot[0]} dy="-0.25em" className="font-semibold">
                        {name}
                      </tspan>
                      <tspan x={spot[0]} dy="1.3em">
                        {amount}
                      </tspan>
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
            <SliceKey slot={detail.slot} />
            <span className="font-semibold text-gray-900">{detail.name}</span>
            <span className="tabular-nums text-gray-900">
              {formatWholeCurrency(detail.value, currency)} · {percent(detail.value, total)}
            </span>
            {detail.note && <span>{detail.note}</span>}
          </p>
        ) : (
          <p>Touche une part pour voir son détail.</p>
        )}
      </div>
    </div>
  )
}
