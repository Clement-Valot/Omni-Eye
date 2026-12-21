// frontend/src/pages/ReadingPage.tsx
import { ReadingEntryForm, type ReadingMetrics } from '@/components/domain/ReadingEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'

function asReadingMetrics(metrics: Entry['metrics']): ReadingMetrics | null {
  if (typeof metrics.book === 'string' && typeof metrics.finished === 'boolean') {
    return metrics as unknown as ReadingMetrics
  }
  return null
}

export function ReadingPage() {
  const { data, isLoading, isError } = useEntries({ domain: 'READING', limit: 50 })
  // Compteur annuel séparé : la liste n'affiche que les 50 dernières sessions.
  const year = new Date().getFullYear()
  const yearQuery = useEntries({ domain: 'READING', from: `${year}-01-01`, to: `${year}-12-31`, limit: 500 })
  const deleteEntry = useDeleteEntry()

  const yearEntries = (yearQuery.data?.data ?? []).map((e) => asReadingMetrics(e.metrics))
  const booksFinished = yearEntries.filter((m) => m?.finished).length
  const pagesRead = yearEntries.reduce((sum, m) => sum + (m?.pages ?? 0), 0)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">📚 Lecture</h1>
        <p className="mt-1 text-sm text-gray-500">Sessions de lecture et livres terminés</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:max-w-md">
        <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Livres finis en {year}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{yearQuery.isLoading ? '…' : booksFinished}</p>
        </div>
        <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Pages en {year}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">
            {yearQuery.isLoading ? '…' : pagesRead.toLocaleString('fr-FR')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <ReadingEntryForm />

        <EntryList
          title="Sessions récentes"
          entries={data?.data}
          isLoading={isLoading}
          isError={isError}
          onDelete={(id) => void deleteEntry.mutateAsync(id)}
          isDeleting={deleteEntry.isPending}
          emptyLabel="Aucune session enregistrée"
          renderPrimary={(entry) => {
            const m = asReadingMetrics(entry.metrics)
            if (!m) return '—'
            return m.author ? `${m.book} — ${m.author}` : m.book
          }}
          renderSecondary={(entry) => {
            const m = asReadingMetrics(entry.metrics)
            const parts = [formatDay(entry.date)]
            if (m?.pages !== undefined) parts.push(`${m.pages} p.`)
            if (m?.durationMin !== undefined) parts.push(`${m.durationMin} min`)
            return parts.join(' · ')
          }}
          renderBadge={(entry) =>
            asReadingMetrics(entry.metrics)?.finished ? (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                Terminé
              </span>
            ) : null
          }
        />
      </div>
    </div>
  )
}
