// frontend/src/components/charts/ProjectionChart.tsx
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { formatCompact, formatWholeCurrency } from '@/utils/format'

export interface ProjectionPoint {
  year: number // année calendaire
  capital: number
}

function ProjectionTooltip({ active, payload, currency }: TooltipProps<number, string> & { currency: string }) {
  const point = payload?.[0]?.payload as ProjectionPoint | undefined
  if (!active || !point) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{point.year}</p>
      <p className="mt-1 text-sm font-semibold text-gray-900">{formatWholeCurrency(point.capital, currency)}</p>
    </div>
  )
}

export function ProjectionChart({ data, currency }: { data: ProjectionPoint[]; currency: string }) {
  return (
    <div className="trend-chart h-56">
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
          <Line
            dataKey="capital"
            type="monotone"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 5, className: 'trend-dot' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
