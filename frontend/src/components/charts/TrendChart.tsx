// frontend/src/components/charts/TrendChart.tsx
//
// Graphique mono-série (une seule couleur, pas de légende). Les couleurs
// passent par des classes CSS (index.css, `.trend-chart`) et non par les
// props Recharts : la palette suit le thème clair/sombre sans re-render.
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from 'recharts'
import type { TrendBucket } from '@/types'
import { formatCompact } from '@/utils/format'
import { formatPeriodLong, formatPeriodTick } from '@/utils/trendRange'
import type { SeriesPoint } from './series'

export interface TrendChartProps {
  data: SeriesPoint[]
  kind: 'bar' | 'line'
  bucket: TrendBucket
  seriesLabel: string
  formatValue: (value: number) => string
  yDomain?: [number | 'auto', number | 'auto']
  // Graduations de l'axe Y (défaut : nombre compact).
  formatTick?: (value: number) => string
}

const CHART_HEIGHT = 192

function ChartTooltip({
  active,
  payload,
  bucket,
  seriesLabel,
  formatValue,
}: TooltipProps<number, string> & Pick<TrendChartProps, 'bucket' | 'seriesLabel' | 'formatValue'>) {
  const point = payload?.[0]?.payload as SeriesPoint | undefined
  if (!active || !point) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{formatPeriodLong(point.period, bucket)}</p>
      <p className="mt-1 flex items-center gap-2">
        <span aria-hidden className="trend-key inline-block h-0.5 w-3 rounded-full" />
        <span className="text-sm font-semibold text-gray-900">
          {point.value === null ? '—' : formatValue(point.value)}
        </span>
        <span className="text-gray-500">{seriesLabel}</span>
      </p>
    </div>
  )
}

// Point affiché seulement s'il est isolé (voisins sans mesure) : sinon une
// mesure unique entourée de trous serait invisible sur une courbe sans points.
interface DotProps {
  cx?: number
  cy?: number
  index?: number
}

export function TrendChart({
  data,
  kind,
  bucket,
  seriesLabel,
  formatValue,
  yDomain,
  formatTick = formatCompact,
}: TrendChartProps) {
  const commonAxes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="period"
        tickFormatter={(p: string) => formatPeriodTick(p, bucket, data.length > 12)}
        tickLine={false}
        minTickGap={16}
        tickMargin={8}
      />
      <YAxis
        width={44}
        tickLine={false}
        axisLine={false}
        tickCount={4}
        allowDecimals={false}
        domain={yDomain ?? [0, 'auto']}
        tickFormatter={(v: number) => formatTick(v)}
      />
    </>
  )

  const tooltip = (
    <Tooltip
      isAnimationActive={false}
      cursor={kind === 'bar' ? { className: 'trend-cursor' } : { className: 'trend-crosshair' }}
      content={<ChartTooltip bucket={bucket} seriesLabel={seriesLabel} formatValue={formatValue} />}
    />
  )

  return (
    <div className="trend-chart" style={{ height: CHART_HEIGHT }}>
      <ResponsiveContainer width="100%" height="100%">
        {kind === 'bar' ? (
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -8 }} barCategoryGap="20%">
            {commonAxes}
            {tooltip}
            <Bar dataKey="value" name={seriesLabel} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        ) : (
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
            {commonAxes}
            {tooltip}
            <Line
              dataKey="value"
              name={seriesLabel}
              type="linear"
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
              activeDot={{ r: 5, className: 'trend-dot' }}
              dot={({ cx, cy, index }: DotProps) => {
                const isolated =
                  index !== undefined &&
                  data[index]?.value !== null &&
                  (data[index - 1]?.value ?? null) === null &&
                  (data[index + 1]?.value ?? null) === null
                return isolated && cx !== undefined && cy !== undefined ? (
                  <circle key={`dot-${index}`} cx={cx} cy={cy} r={4} className="trend-dot" />
                ) : (
                  <g key={`dot-${index ?? 'x'}`} />
                )
              }}
            />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}
