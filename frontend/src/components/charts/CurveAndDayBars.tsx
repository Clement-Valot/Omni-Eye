// frontend/src/components/charts/CurveAndDayBars.tsx
//
// Un cumul en courbe (axe de gauche) et une colonne par jour (axe de droite).
// Un clic sur un jour le sélectionne.
import type { ReactElement } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, Rectangle, ResponsiveContainer, Tooltip, XAxis, YAxis, type RectangleProps } from 'recharts'
import { formatDay } from '@/utils/date'
import { formatCompact } from '@/utils/format'
import { formatPeriodTick } from '@/utils/trendRange'

const MIN_BAR_WIDTH = 3
const YEAR_DAYS = 366

// Sur une longue période, un jour fait moins d'un pixel : la colonne garde une largeur visible.
function DayBar({ x = 0, width = 0, height = 0, ...rest }: RectangleProps) {
  if (height === 0) return <g />
  const visible = Math.max(MIN_BAR_WIDTH, width)
  return <Rectangle {...rest} x={x - (visible - width) / 2} width={visible} height={height} />
}

interface CurveAndDayBarsProps<T extends { period: string }> {
  data: T[]
  curveKey: keyof T & string
  barKey: keyof T & string
  selected: string | null
  onSelect: (day: string) => void
  tooltip: ReactElement
  className?: string // hauteur
}

export function CurveAndDayBars<T extends { period: string }>({ data, curveKey, barKey, selected, onSelect, tooltip, className = 'h-64 sm:h-80' }: CurveAndDayBarsProps<T>) {
  const formatTick = (period: string): string =>
    data.length > YEAR_DAYS ? formatDay(period, { month: 'short', year: '2-digit' }) : formatPeriodTick(period, 'day')
  return (
    <div className={`trend-chart wealth-chart ${className}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          barCategoryGap="20%"
          onClick={(state) => state?.activeLabel && onSelect(state.activeLabel)}
        >
          <CartesianGrid vertical={false} />
          <XAxis dataKey="period" tickFormatter={formatTick} tickLine={false} minTickGap={24} tickMargin={8} />
          <YAxis
            yAxisId="curve"
            width={44}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            domain={['auto', 'auto']}
            tickFormatter={formatCompact}
          />
          <YAxis
            yAxisId="bar"
            orientation="right"
            width={44}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            domain={[0, 'auto']}
            tickFormatter={formatCompact}
          />
          <Tooltip isAnimationActive={false} cursor={{ className: 'trend-crosshair' }} content={tooltip} />
          <Bar yAxisId="bar" dataKey={barKey} radius={[4, 4, 0, 0]} maxBarSize={24} shape={<DayBar />} isAnimationActive={false}>
            {data.map(({ period }) => (
              <Cell key={period} fillOpacity={selected && period !== selected ? 0.45 : 1} />
            ))}
          </Bar>
          <Line
            yAxisId="curve"
            dataKey={curveKey}
            type="linear"
            strokeWidth={2}
            connectNulls
            dot={false}
            activeDot={{ r: 5, className: 'trend-dot' }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
