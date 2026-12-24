// frontend/src/components/charts/TrendCard.tsx
import { useId, useState } from 'react'
import { formatPeriodLong } from '@/utils/trendRange'
import { TrendChart, type TrendChartProps } from './TrendChart'
import { hasData } from './series'

interface TrendCardProps extends TrendChartProps {
  title: string
  // Chiffre clé de la plage (total ou moyenne), affiché au-dessus du graphique.
  summary?: string
  summaryCaption?: string
  isLoading: boolean
  isError: boolean
  // Rechargement en arrière-plan (changement de plage) : rendu estompé.
  isFetching?: boolean
}

export function TrendCard({ title, summary, summaryCaption, isLoading, isError, isFetching, ...chart }: TrendCardProps) {
  const [showTable, setShowTable] = useState(false)
  const tableId = useId()
  const empty = !hasData(chart.data, chart.kind)

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-gray-500">{title}</h2>
          {summary !== undefined && !isLoading && !isError && (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-bold text-gray-900">{summary}</span>
              {summaryCaption && <span className="text-xs text-gray-500">{summaryCaption}</span>}
            </p>
          )}
        </div>
        {!isLoading && !isError && !empty && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-expanded={showTable}
            aria-controls={tableId}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700"
          >
            {showTable ? 'Graphique' : 'Tableau'}
          </button>
        )}
      </div>

      <div className="mt-3">
        {isLoading ? (
          <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
        ) : isError ? (
          <p className="flex h-48 items-center justify-center text-sm text-red-600">
            Impossible de charger la tendance
          </p>
        ) : empty ? (
          <p className="flex h-48 items-center justify-center text-sm text-gray-400">
            Pas encore de données sur la période
          </p>
        ) : showTable ? (
          <div id={tableId} className="scrollbar-thin h-48 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-gray-500">
                <tr>
                  <th className="py-1 font-medium">Période</th>
                  <th className="py-1 text-right font-medium">{chart.seriesLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[...chart.data].reverse().map((p) => (
                  <tr key={p.period}>
                    <td className="py-1 text-gray-600">{formatPeriodLong(p.period, chart.bucket)}</td>
                    <td className="py-1 text-right tabular-nums text-gray-900">
                      {p.value === null ? '—' : chart.formatValue(p.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            id={tableId}
            role="img"
            aria-label={`${title} : graphique, détail disponible via le bouton Tableau`}
            className={`transition-opacity ${isFetching ? 'opacity-50' : ''}`}
          >
            <TrendChart {...chart} />
          </div>
        )}
      </div>
    </section>
  )
}
