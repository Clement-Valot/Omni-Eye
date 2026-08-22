// frontend/src/pages/SportPage.tsx
import { SportEntryForm, type SportMetrics } from '@/components/domain/SportEntryForm'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'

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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        <SportEntryForm />

        <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
            Séances récentes
          </h2>

          {isLoading && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
              ))}
            </div>
          )}

          {isError && (
            <p className="text-sm text-red-600">
              Impossible de charger les séances. Réessaie plus tard.
            </p>
          )}

          {!isLoading && !isError && data?.data.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-gray-400">
              <span className="text-4xl">📋</span>
              <p className="text-sm">Aucune séance enregistrée</p>
            </div>
          )}

          {!isLoading && !isError && data && data.data.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {data.data.map((entry) => {
                const metrics = asSportMetrics(entry.metrics)
                return (
                  <li key={entry.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800">
                        {metrics?.activity ?? '—'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {new Date(entry.date).toLocaleDateString('fr-FR')}
                        {metrics && ` · ${metrics.durationMin} min`}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {metrics && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            INTENSITY_BADGE[metrics.intensity] ?? 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {INTENSITY_LABELS[metrics.intensity] ?? metrics.intensity}
                        </span>
                      )}
                      <button
                        onClick={() => void deleteEntry.mutateAsync(entry.id)}
                        disabled={deleteEntry.isPending}
                        className="rounded p-1 text-gray-400 hover:text-red-600 disabled:opacity-50"
                        title="Supprimer"
                      >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
