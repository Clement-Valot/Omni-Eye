// frontend/src/components/charts/DomainTrends.tsx
import { useState } from 'react'
import { useTrends } from '@/hooks/useTrends'
import type { Domain } from '@/types'
import { BUCKET_UNIT, rangeCaption, trendWindow, type TrendRange, type TrendWindow } from '@/utils/trendRange'
import { RangeSelector } from './RangeSelector'
import { TrendCard } from './TrendCard'
import { summarize, toSeries, trimStart, type SeriesSpec } from './series'

export interface TrendDefinition {
  domain: Domain
  // Le titre dépend de la granularité : « Temps de sport par semaine ».
  title: (unit: string) => string
  spec: SeriesSpec
  // Barres pour les cumuls (durée, nombre), courbe pour les niveaux (moyennes).
  kind: 'bar' | 'line'
  seriesLabel: string
  formatValue: (value: number) => string
  yDomain?: [number | 'auto', number | 'auto']
  formatTick?: (value: number) => string
  // Masqué sans donnée sur la période : source que tout le monde n'utilise pas.
  optional?: boolean
}

function DomainTrendCard({
  definition,
  span,
  range,
}: {
  definition: TrendDefinition
  span: TrendWindow
  range: TrendRange
}) {
  const { data, isLoading, isError, isFetching } = useTrends({ ...span, domain: definition.domain })
  const points = data?.points ?? []
  const bucket = data?.bucket ?? span.bucket
  const total = summarize(points, definition.spec)
  if (definition.optional && (definition.spec.kind === 'avg' ? total === null : !total)) return null
  const series = toSeries(points, definition.spec)
  const caption = definition.spec.kind === 'avg' ? 'moyenne' : 'total'

  return (
    <TrendCard
      title={definition.title(BUCKET_UNIT[bucket])}
      summary={total === null ? undefined : definition.formatValue(total)}
      summaryCaption={`${caption} sur ${rangeCaption(range)}`}
      isLoading={isLoading}
      isError={isError}
      isFetching={isFetching}
      data={range === 'all' ? trimStart(series, definition.kind) : series}
      kind={definition.kind}
      bucket={bucket}
      seriesLabel={definition.seriesLabel}
      formatValue={definition.formatValue}
      yDomain={definition.yDomain}
      formatTick={definition.formatTick}
    />
  )
}

// Sélecteur de plage + grille de graphiques d'une page de domaine.
export function DomainTrends({
  definitions,
  defaultRange = '12w',
  onRangeChange,
}: {
  definitions: TrendDefinition[]
  defaultRange?: TrendRange
  onRangeChange?: (range: TrendRange) => void // période gardée d'un onglet à l'autre
}) {
  const [range, setRange] = useState<TrendRange>(defaultRange)
  const span = trendWindow(range)

  return (
    <section aria-label="Tendances" className="space-y-4">
      <RangeSelector
        value={range}
        onChange={(value) => {
          setRange(value)
          onRangeChange?.(value)
        }}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {definitions.map((definition) => (
          <DomainTrendCard
            key={`${definition.domain}-${definition.seriesLabel}`}
            definition={definition}
            span={span}
            range={range}
          />
        ))}
      </div>
    </section>
  )
}
