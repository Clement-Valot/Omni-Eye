// frontend/src/components/charts/ProjectionChart.tsx
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { formatCompact, formatWholeCurrency } from '@/utils/format'

export interface ProjectionPoint {
  year: number // année calendaire
  investi: number
  epargne: number // sans aucun placement
  epargneReelle: number // la même somme, en euros d'aujourd'hui
}

export const seriesColor = (slot: number): string => `var(--series-${slot + 1})`

export function SeriesKey({ slot }: { slot: number }) {
  return <span aria-hidden className="series-colors h-3 w-3 shrink-0 rounded-sm" style={{ background: seriesColor(slot) }} />
}

export const PROJECTION_SERIES = [
  { key: 'investi', label: 'Investi', slot: 0 },
  { key: 'epargne', label: 'Épargné, sans placement', slot: 1 },
  { key: 'epargneReelle', label: "Épargné, après inflation", slot: 2 },
] as const

function ProjectionTooltip({ active, payload, currency }: TooltipProps<number, string> & { currency: string }) {
  const point = payload?.[0]?.payload as ProjectionPoint | undefined
  if (!active || !point) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{point.year}</p>
      {PROJECTION_SERIES.map(({ key, label, slot }) => (
        <p key={key} className="mt-1 flex items-center gap-2">
          <SeriesKey slot={slot} />
          <span className="text-sm font-semibold text-gray-900">{formatWholeCurrency(point[key], currency)}</span>
          <span className="text-gray-500">{label}</span>
        </p>
      ))}
    </div>
  )
}

export function ProjectionChart({ data, currency }: { data: ProjectionPoint[]; currency: string }) {
  return (
    <div className="trend-chart series-colors h-64 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="year" tickLine={false} minTickGap={16} tickMargin={8} />
          <YAxis width={48} tickLine={false} axisLine={false} tickCount={5} domain={[0, 'auto']} tickFormatter={formatCompact} />
          <Tooltip
            isAnimationActive={false}
            cursor={{ className: 'trend-crosshair' }}
            content={<ProjectionTooltip currency={currency} />}
          />
          {PROJECTION_SERIES.map(({ key, slot }) => (
            <Line
              key={key}
              dataKey={key}
              className={`series-${slot + 1}`}
              type="monotone"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, style: { fill: seriesColor(slot) } }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
