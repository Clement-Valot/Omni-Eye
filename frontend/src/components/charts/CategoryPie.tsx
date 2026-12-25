// frontend/src/components/charts/CategoryPie.tsx
//
// Huit teintes validées (index.css). Au-delà, les mêmes teintes sont hachurées :
// une couleur inventée se confondrait avec une autre. La légende nomme chaque part.
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipProps } from 'recharts'
import { formatCurrency } from '@/utils/format'

const HUES = 8

export interface Slice {
  name: string
  value: number
  slot: number | null // rang de la catégorie, null : à classer
}

const hue = (slot: number): string => `var(--pie-${(slot % HUES) + 1})`

export function SliceKey({ slot }: { slot: number | null }) {
  const background =
    slot === null
      ? 'rgb(var(--c-gray-300))'
      : slot < HUES
        ? hue(slot)
        : `repeating-linear-gradient(45deg, ${hue(slot)} 0 3px, rgb(var(--c-surface)) 3px 5px)`
  return <span aria-hidden className="pie-colors h-3 w-3 shrink-0 rounded-sm" style={{ background }} />
}

function SliceTooltip({ active, payload, total, currency }: TooltipProps<number, string> & { total: number; currency: string }) {
  const slice = payload?.[0]?.payload as Slice | undefined
  if (!active || !slice) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{slice.name}</p>
      <p className="mt-1 text-sm font-semibold text-gray-900">
        {formatCurrency(slice.value, currency)} · {Math.round((slice.value / total) * 100)} %
      </p>
    </div>
  )
}

export function CategoryPie({ slices, currency }: { slices: Slice[]; currency: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const hatched = [...new Set(slices.flatMap(({ slot }) => (slot !== null && slot >= HUES ? [slot] : [])))]
  return (
    <div className="pie-colors pie-chart h-56 w-56 shrink-0 sm:h-44 sm:w-44">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <defs>
            {hatched.map((slot) => (
              <pattern key={slot} id={`pie-hatch-${slot}`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" style={{ fill: hue(slot) }} />
                <rect width="2" height="7" style={{ fill: 'rgb(var(--c-surface))' }} />
              </pattern>
            ))}
          </defs>
          <Pie data={slices} dataKey="value" nameKey="name" outerRadius="100%" startAngle={90} endAngle={-270} isAnimationActive={false}>
            {slices.map(({ name, slot }) => (
              <Cell
                key={name}
                style={{ fill: slot === null ? 'rgb(var(--c-gray-300))' : slot < HUES ? hue(slot) : `url(#pie-hatch-${slot})` }}
              />
            ))}
          </Pie>
          <Tooltip isAnimationActive={false} content={<SliceTooltip total={total} currency={currency} />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}
