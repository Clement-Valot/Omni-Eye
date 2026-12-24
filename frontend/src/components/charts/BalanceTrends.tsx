// frontend/src/components/charts/BalanceTrends.tsx
import { useState } from 'react'
import { useBalances } from '@/hooks/useTrends'
import { formatCurrency } from '@/utils/format'
import { trendWindow, type TrendRange } from '@/utils/trendRange'
import { RangeSelector } from './RangeSelector'
import { TrendCard } from './TrendCard'
import { trimStart } from './series'

// Évolution du patrimoine : un graphique par devise (petits multiples), jamais
// deux devises sur le même axe — pas de conversion de change (dette connue).
export function BalanceTrends() {
  const [range, setRange] = useState<TrendRange>('12m')
  const span = trendWindow(range)
  const { data, isLoading, isError, isFetching } = useBalances(span)
  const points = data?.points ?? []
  const bucket = data?.bucket ?? span.bucket
  const currencies = [...new Set(points.flatMap((p) => Object.keys(p.totals)))].sort()

  return (
    <section aria-label="Évolution du patrimoine" className="space-y-4">
      <RangeSelector value={range} onChange={setRange} />
      {isLoading || isError || currencies.length === 0 ? (
        <TrendCard
          title="Patrimoine"
          isLoading={isLoading}
          isError={isError}
          data={[]}
          kind="line"
          bucket={bucket}
          seriesLabel="Patrimoine"
          formatValue={(v) => formatCurrency(v, 'EUR')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {currencies.map((currency) => {
            const series = points.map((p) => ({ period: p.period, value: p.totals[currency] ?? null }))
            const last = [...series].reverse().find((p) => p.value !== null)?.value ?? null
            const format = (v: number): string => formatCurrency(v, currency)
            return (
              <TrendCard
                key={currency}
                title={`Patrimoine ${currency}`}
                summary={last === null ? undefined : format(last)}
                summaryCaption="dernier solde connu"
                isLoading={false}
                isError={false}
                isFetching={isFetching}
                data={range === 'all' ? trimStart(series, 'line') : series}
                kind="line"
                bucket={bucket}
                seriesLabel={`Patrimoine ${currency}`}
                formatValue={format}
                yDomain={['auto', 'auto']}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
