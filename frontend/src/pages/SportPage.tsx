// frontend/src/pages/SportPage.tsx
import { SportEntryForm, type SportMetrics } from '@/components/domain/SportEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'

const INTENSITY_BADGE: Record<string, string> = {
  low: 'bg-gray-100 text-gray-600',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-red-100 text-red-700',
}

const INTENSITY_LABELS: Record<string, string> = {
  low: 'Faible',
  medium: 'Modérée',
  high: 'Élevée',
}

// Les metrics sont un Record<string, unknown> côté API (MVP, cf. types/index.ts).
// On les valide superficiellement ici plutôt que de faire confiance au cast.
function asSportMetrics(metrics: Entry['metrics']): SportMetrics | null {
  if (
    typeof metrics.activity === 'string' &&
    typeof metrics.durationMin === 'number' &&
    typeof metrics.intensity === 'string'
  ) {
    return metrics as unknown as SportMetrics
  }
  return null
}

export function SportPage() {
  const { data, isLoading, isError } = useEntries({ domain: 'SPORT', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🏃 Sport</h1>
        <p className="mt-1 text-sm text-gray-500">Suivi des séances d'activité physique</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <SportEntryForm />

        <EntryList
          title="Séances récentes"
          entries={data?.data}
          isLoading={isLoading}
          isError={isError}
          onDelete={(id) => void deleteEntry.mutateAsync(id)}
          isDeleting={deleteEntry.isPending}
          emptyLabel="Aucune séance enregistrée"
          renderPrimary={(entry) => asSportMetrics(entry.metrics)?.activity ?? '—'}
          renderSecondary={(entry) => {
            const metrics = asSportMetrics(entry.metrics)
            return (
              <>
                {formatDay(entry.date)}
                {metrics && ` · ${metrics.durationMin} min`}
              </>
            )
          }}
          renderBadge={(entry) => {
            const metrics = asSportMetrics(entry.metrics)
            if (!metrics) return null
            return (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  INTENSITY_BADGE[metrics.intensity] ?? 'bg-gray-100 text-gray-600'
                }`}
              >
                {INTENSITY_LABELS[metrics.intensity] ?? metrics.intensity}
              </span>
            )
          }}
        />
      </div>
    </div>
  )
}
