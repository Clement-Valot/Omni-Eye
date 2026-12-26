// frontend/src/components/charts/PortfolioChart.tsx
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import type { PortfolioPoint, PortfolioReturns } from '@/types'
import { formatDay } from '@/utils/date'
import { formatCompact, formatCurrency } from '@/utils/format'
import { gainOf, yearMarks, type YearMark } from '@/utils/portfolio'

const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })

export const formatRate = (value: number): string => percent.format(value / 100)

const markColor = (taux: number): string => (taux > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-600')

// Au-dessus de la courbe, à gauche du trait. L'année en cours est une ligne plus
// bas : en janvier, son trait touche celui de décembre.
function MarkLabel({ viewBox, mark }: { viewBox?: { x?: number; y?: number }; mark: YearMark }) {
  return (
    <text
      x={(viewBox?.x ?? 0) - 4}
      y={(viewBox?.y ?? 0) - (mark.enCours ? 6 : 22)}
      textAnchor="end"
      className={`fill-current text-xs font-semibold ${markColor(mark.taux)}`}
    >
      {mark.annee} : {formatRate(mark.taux)}
    </text>
  )
}

function PortfolioTooltip({ active, payload, invested }: TooltipProps<number, string> & { invested: number }) {
  const point = payload?.[0]?.payload as PortfolioPoint | undefined
  if (!active || !point) return null
  const { ecart } = gainOf(invested, point.valeur)
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">Semaine du {formatDay(point.semaine, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <p className="mt-1 text-sm font-semibold text-gray-900">{formatCurrency(point.valeur, 'EUR')}</p>
      <p className="mt-0.5 text-gray-500">
        {formatCurrency(Math.abs(ecart), 'EUR')} {ecart >= 0 ? 'au-dessus' : 'au-dessous'} du prix d'achat
      </p>
    </div>
  )
}

interface PortfolioChartProps {
  data: PortfolioPoint[]
  invested: number
  annees: PortfolioReturns['annees']
}

export function PortfolioChart({ data, invested, annees }: PortfolioChartProps) {
  return (
    <div className="trend-chart h-64 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 40, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="semaine"
            tickFormatter={(week: string) => formatDay(week, { month: 'short', year: '2-digit' })}
            tickLine={false}
            minTickGap={40}
            tickMargin={8}
          />
          <YAxis width={48} tickLine={false} axisLine={false} tickCount={5} domain={[0, 'auto']} tickFormatter={formatCompact} />
          <Tooltip isAnimationActive={false} cursor={{ className: 'trend-crosshair' }} content={<PortfolioTooltip invested={invested} />} />
          <ReferenceLine y={invested} strokeWidth={2} strokeDasharray="6 4" style={{ stroke: 'rgb(var(--c-gray-500))' }} />
          {yearMarks(data, annees).map((mark) => (
            <ReferenceLine
              key={mark.annee}
              x={mark.semaine}
              stroke="currentColor"
              strokeWidth={2}
              strokeDasharray="4 4"
              className={markColor(mark.taux)}
              label={<MarkLabel mark={mark} />}
            />
          ))}
          <Line
            dataKey="valeur"
            type="linear"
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
