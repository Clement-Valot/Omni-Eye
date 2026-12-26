// frontend/src/components/charts/WealthTrends.tsx
//
// Patrimoine (courbe, axe de gauche) et dépenses de chaque jour (barres, axe
// de droite). Deux échelles à la demande de l'utilisateur : chaque axe porte
// son nom et l'infobulle donne les deux montants. Un clic sur un jour ouvre ses
// dépenses. Un graphique par devise.
import { useId, useState, type ReactNode } from 'react'
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts'
import { TransactionRow } from '@/components/domain/TransactionRow'
import { useAssignCategory, useCategories, useSpending } from '@/hooks/useTransactions'
import { useBalances } from '@/hooks/useTrends'
import type { SpendingOperation } from '@/types'
import { formatCompact, formatCurrency } from '@/utils/format'
import { formatPeriodLong, formatPeriodTick, trendWindow, type TrendRange } from '@/utils/trendRange'
import { RangeSelector } from './RangeSelector'
import { wealthSeries, type WealthPoint } from './series'

const RANGES: TrendRange[] = ['30d', '12w', '12m']

// « 5 opérations (2 récurrentes) »
function operationCount({ operations, recurring }: WealthPoint): string {
  const total = `${operations} opération${operations > 1 ? 's' : ''}`
  return recurring > 0 ? `${total} (${recurring} récurrente${recurring > 1 ? 's' : ''})` : total
}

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
      <p className="mt-0.5 pl-5 text-gray-500">{operationCount(point)}</p>
    </div>
  )
}

interface DaysProps {
  data: WealthPoint[]
  currency: string
  selected: string | null
  onSelect: (day: string) => void
}

function WealthChart({ data, currency, selected, onSelect }: DaysProps) {
  return (
    <div className="trend-chart wealth-chart h-64 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          barCategoryGap="20%"
          onClick={(state) => state?.activeLabel && onSelect(state.activeLabel)}
        >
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
          <Bar yAxisId="spending" dataKey="spending" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {data.map(({ period }) => (
              <Cell key={period} fillOpacity={selected && period !== selected ? 0.45 : 1} />
            ))}
          </Bar>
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

function WealthTable({ data, currency, selected, onSelect }: DaysProps) {
  return (
    <div className="scrollbar-thin h-64 overflow-y-auto sm:h-80">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-surface text-left text-xs text-gray-500">
          <tr>
            <th className="py-1 font-medium">Jour</th>
            <th className="py-1 text-right font-medium">Patrimoine</th>
            <th className="py-1 text-right font-medium">Dépenses</th>
            <th className="py-1 text-right font-medium">Opérations</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {[...data].reverse().map((point) => (
            <tr key={point.period}>
              <td className="py-1 text-gray-600">
                <button
                  type="button"
                  onClick={() => onSelect(point.period)}
                  aria-pressed={point.period === selected}
                  className="text-left underline decoration-gray-300 underline-offset-2 hover:text-gray-900"
                >
                  {formatPeriodLong(point.period, 'day')}
                </button>
              </td>
              <td className="py-1 text-right tabular-nums text-gray-900">
                {point.wealth === null ? '—' : formatCurrency(point.wealth, currency)}
              </td>
              <td className="py-1 text-right tabular-nums text-gray-900">{formatCurrency(point.spending, currency)}</td>
              <td className="py-1 text-right tabular-nums text-gray-900">
                {point.operations}
                {point.recurring > 0 && ` (${point.recurring})`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DayOperations({ point, operations, currency, onClose }: {
  point: WealthPoint
  operations: SpendingOperation[]
  currency: string
  onClose: () => void
}) {
  const categories = useCategories()
  const assign = useAssignCategory()
  const day = formatPeriodLong(point.period, 'day')
  return (
    <section aria-label={`Dépenses du ${day}`} className="mt-4 border-t border-gray-200 pt-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-gray-700">Dépenses du {day}</h3>
          <p className="text-xs text-gray-500">
            {operations.length > 0 ? `${formatCurrency(point.spending, currency)}, ${operationCount(point)}` : 'Aucune dépense ce jour-là.'}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer le détail du jour" className="icon-btn shrink-0">
          ✕
        </button>
      </div>
      {(assign.isError || categories.isError) && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {assign.error?.message ?? 'Impossible de charger les catégories.'}
        </p>
      )}
      <ul className="scrollbar-thin max-h-[28rem] divide-y divide-gray-100 overflow-y-auto pr-2">
        {operations.map((operation) => (
          <TransactionRow
            key={operation.id}
            transaction={operation}
            categories={categories.data ?? []}
            disabled={assign.isPending || !categories.data}
            recurring={operation.recurrente}
            onAssign={assign.mutate}
          />
        ))}
      </ul>
    </section>
  )
}

interface WealthCardProps {
  data: WealthPoint[]
  operations: SpendingOperation[]
  currency: string
  isFetching: boolean
  actions: ReactNode
}

function WealthCard({ data, operations, currency, isFetching, actions }: WealthCardProps) {
  const [showTable, setShowTable] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const contentId = useId()
  const point = data.find(({ period }) => period === selected)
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
            <WealthTable data={data} currency={currency} selected={selected} onSelect={setSelected} />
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
              <WealthChart data={data} currency={currency} selected={point ? selected : null} onSelect={setSelected} />
            </div>
          </div>
        )}
      </div>
      {point && (
        <DayOperations
          point={point}
          operations={operations.filter(({ date }) => date.slice(0, 10) === point.period)}
          currency={currency}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  )
}

// `actions` : boutons en haut à droite du premier encadré.
export function WealthTrends({ actions }: { actions?: ReactNode }) {
  const [range, setRange] = useState<TrendRange>('12w')
  // Toujours jour par jour : ce sont les dépenses quotidiennes qui sont comparées.
  const span = { ...trendWindow(range), bucket: 'day' as const }
  const balances = useBalances(span)
  const spending = useSpending(span.from, span.to)
  const byCurrency = wealthSeries(balances.data?.points ?? [], spending.data ?? [])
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
            operations={(spending.data ?? []).filter((operation) => operation.currency === currency)}
            currency={currency}
            actions={index === 0 ? actions : null}
            isFetching={balances.isPlaceholderData || spending.isPlaceholderData}
          />
        ))
      )}
    </section>
  )
}
