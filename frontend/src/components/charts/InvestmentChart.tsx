// frontend/src/components/charts/InvestmentChart.tsx
//
// Valeur d'un placement à chaque relevé, total versé et rendement de chaque
// année. Axe proportionnel au temps : les relevés ne sont pas réguliers.
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import type { Investment, InvestmentStatement } from '@/types'
import { formatDay } from '@/utils/date'
import { formatCompact, formatCurrency } from '@/utils/format'
import { gainOf } from '@/utils/portfolio'
import { markColor, YearMarkLabel } from './YearMarkLabel'

type Point = InvestmentStatement & { jour: number }

const MONTHS_ONLY_MS = 300 * 86_400_000
const toDate = (jour: number): string => new Date(jour).toISOString().slice(0, 10)

function StatementTooltip({ active, payload }: TooltipProps<number, string>) {
  const point = payload?.[0]?.payload as Point | undefined
  if (!active || !point) return null
  const gain = point.verse === null ? null : gainOf(point.verse, point.valeur).ecart
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{formatDay(point.date, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <p className="mt-1 text-sm font-semibold text-gray-900">{formatCurrency(point.valeur, 'EUR')}</p>
      {gain !== null && (
        <p className="mt-0.5 text-gray-500">
          {formatCurrency(Math.abs(gain), 'EUR')} {gain >= 0 ? 'au-dessus' : 'au-dessous'} du total versé
        </p>
      )}
      {point.revenus > 0 && <p className="mt-0.5 text-gray-500">{formatCurrency(point.revenus, 'EUR')} de dividendes reçus</p>}
    </div>
  )
}

export function InvestmentChart({ releves, annees }: { releves: InvestmentStatement[]; annees: Investment['rendement']['annees'] }) {
  const data: Point[] = releves.map((releve) => ({ ...releve, jour: Date.parse(releve.date) }))
  const last = data[data.length - 1].jour
  const isShort = last - data[0].jour < MONTHS_ONLY_MS
  return (
    <div className="trend-chart h-64 sm:h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 40, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="jour"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            ticks={data.map(({ jour }) => jour)}
            tickFormatter={(jour: number) =>
              formatDay(toDate(jour), isShort ? { day: 'numeric', month: 'short' } : { month: 'short', year: '2-digit' })
            }
            tickLine={false}
            minTickGap={40}
            tickMargin={8}
          />
          <YAxis width={48} tickLine={false} axisLine={false} tickCount={5} domain={['auto', 'auto']} tickFormatter={formatCompact} />
          <Tooltip isAnimationActive={false} cursor={{ className: 'trend-crosshair' }} content={<StatementTooltip />} />
          {annees.map((mark) => (
            <ReferenceLine
              key={mark.annee}
              x={mark.enCours ? last : Math.min(last, Date.parse(`${mark.annee}-12-31`))}
              stroke="currentColor"
              strokeWidth={2}
              strokeDasharray="4 4"
              className={markColor(mark.taux)}
              label={<YearMarkLabel mark={mark} />}
            />
          ))}
          <Line
            dataKey="verse"
            type="stepAfter"
            strokeWidth={2}
            strokeDasharray="6 4"
            className="line-invested"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="valeur"
            type="linear"
            strokeWidth={2}
            dot={{ r: 3, className: 'trend-dot' }}
            activeDot={{ r: 5, className: 'trend-dot' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
