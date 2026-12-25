// frontend/src/components/charts/WealthTrends.tsx
//
// Patrimoine (courbe, axe de gauche) et dépenses de chaque jour (barres, axe
// de droite). Deux échelles à la demande de l'utilisateur : chaque axe porte
// son nom et l'infobulle donne les deux montants. Un graphique par devise.
import { useId, useState, type ReactNode } from 'react'
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { useBalances, useSpending } from '@/hooks/useTrends'
import { formatCompact, formatCurrency } from '@/utils/format'
import { formatPeriodLong, formatPeriodTick, trendWindow, type TrendRange } from '@/utils/trendRange'
import { RangeSelector } from './RangeSelector'
import { wealthSeries, type WealthPoint } from './series'

const RANGES: TrendRange[] = ['30d', '12w', '12m']

function WealthTooltip({ active, payload, currency }: TooltipProps<number, string> & { currency: string }) {
  const point = payload?.[0]?.payload as WealthPoint | undefined
  if (!active || !point) return null
  return (
    <div className="rounded-lg bg-surface px-3 py-2 text-xs shadow-lg ring-1 ring-gray-200">
      <p className="text-gray-500">{formatPeriodLong(point.period, 'day')}</p>
      <p className="mt-1 flex items-center gap-2">
        <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" />
        <span className="text-sm font-semibold text-gray-900">
          {point.wealth === null ? '—' : formatCurrency(point.wealth, currency)}
        </span>
        <span className="text-gray-500">patrimoine</span>
      </p>
      <p className="mt-0.5 flex items-center gap-2">
        <span aria-hidden className="spending-key h-3 w-3 rounded-sm" />
        <span className="text-sm font-semibold text-gray-900">{formatCurrency(point.spending, currency)}</span>
        <span className="text-gray-500">dépensés</span>
      </p>
    </div>
  )
}

function WealthChart({ data, currency }: { data: WealthPoint[]; currency: string }) {
  return (
    <div className="trend-chart wealth-chart h-64 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="period"
            tickFormatter={(period: string) => formatPeriodTick(period, 'day')}
            tickLine={false}
            minTickGap={24}
            tickMargin={8}
          />
          <YAxis
            yAxisId="wealth"
            width={44}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            domain={['auto', 'auto']}
            tickFormatter={formatCompact}
          />
          <YAxis
            yAxisId="spending"
            orientation="right"
            width={44}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            domain={[0, 'auto']}
            tickFormatter={formatCompact}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ className: 'trend-crosshair' }}
            content={<WealthTooltip currency={currency} />}
          />
          <Bar yAxisId="spending" dataKey="spending" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          <Line
            yAxisId="wealth"
            dataKey="wealth"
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

function WealthTable({ data, currency }: { data: WealthPoint[]; currency: string }) {
  return (
    <div className="scrollbar-thin h-64 overflow-y-auto sm:h-80">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-left text-xs text-gray-500">
          <tr>
            <th className="py-1 font-medium">Jour</th>
            <th className="py-1 text-right font-medium">Patrimoine</th>
            <th className="py-1 text-right font-medium">Dépenses</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {[...data].reverse().map((point) => (
            <tr key={point.period}>
              <td className="py-1 text-gray-600">{formatPeriodLong(point.period, 'day')}</td>
              <td className="py-1 text-right tabular-nums text-gray-900">
                {point.wealth === null ? '—' : formatCurrency(point.wealth, currency)}
              </td>
              <td className="py-1 text-right tabular-nums text-gray-900">{formatCurrency(point.spending, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface WealthCardProps {
  data: WealthPoint[]
  currency: string
  isFetching: boolean
  actions: ReactNode
}

function WealthCard({ data, currency, isFetching, actions }: WealthCardProps) {
  const [showTable, setShowTable] = useState(false)
  const contentId = useId()
  const last = [...data].reverse().find((point) => point.wealth !== null)?.wealth
  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-gray-500">Patrimoine et dépenses quotidiennes</h2>
          {last != null && (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-bold text-gray-900">{formatCurrency(last, currency)}</span>
              <span className="text-xs text-gray-500">dernier solde connu</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
            type="button"
            onClick={() => setShowTable((shown) => !shown)}
            aria-expanded={showTable}
            aria-controls={contentId}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            {showTable ? 'Graphique' : 'Tableau'}
          </button>
        </div>
      </div>
      <div className="mt-3">
        {showTable ? (
          <div id={contentId}>
            <WealthTable data={data} currency={currency} />
          </div>
        ) : (
          <div id={contentId} className={`transition-opacity ${isFetching ? 'opacity-50' : ''}`}>
            <div className="mb-1 flex justify-between gap-3 text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" />
                Patrimoine ({currency})
              </span>
              <span className="flex items-center gap-1.5">
                Dépenses du jour ({currency})
                <span aria-hidden className="spending-key h-3 w-3 rounded-sm" />
              </span>
            </div>
            <div role="img" aria-label="Patrimoine et dépenses quotidiennes : graphique, détail disponible via le bouton Tableau">
              <WealthChart data={data} currency={currency} />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

// `actions` : boutons en haut à droite du premier encadré.
export function WealthTrends({ actions }: { actions?: ReactNode }) {
  const [range, setRange] = useState<TrendRange>('12w')
  // Toujours jour par jour : ce sont les dépenses quotidiennes qui sont comparées.
  const span = { ...trendWindow(range), bucket: 'day' as const }
  const balances = useBalances(span)
  const spending = useSpending(span)
  const byCurrency = wealthSeries(balances.data?.points ?? [], spending.data?.points ?? [])
  const isLoading = balances.isLoading || spending.isLoading
  const isError = balances.isError || spending.isError

  return (
    <section aria-label="Évolution du patrimoine" className="space-y-4">
      <RangeSelector value={range} onChange={setRange} ranges={RANGES} />
      {isLoading || isError || byCurrency.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl bg-surface p-4 text-center text-sm shadow-sm ring-1 ring-gray-100">
          {isLoading ? (
            <div className="h-full w-full animate-pulse rounded-lg bg-gray-100" />
          ) : isError ? (
            <p className="text-red-600">Impossible de charger le patrimoine.</p>
          ) : (
            <p className="text-gray-500">Connecte une banque et synchronise-la pour voir ton patrimoine.</p>
          )}
        </div>
      ) : (
        byCurrency.map(({ currency, points }, index) => (
          <WealthCard
            key={currency}
            data={points}
            currency={currency}
            actions={index === 0 ? actions : null}
            isFetching={balances.isPlaceholderData || spending.isPlaceholderData}
          />
        ))
      )}
    </section>
  )
}
