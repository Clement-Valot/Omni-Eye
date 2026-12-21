// frontend/src/pages/SportPage.tsx
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useState } from 'react'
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
  const [formOpen, setFormOpen] = useState(false)
  const { data, isLoading, isError } = useEntries({ domain: 'SPORT', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <PageHeader
        title="🏃 Sport"
        subtitle="Suivi des séances d'activité physique"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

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

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouvelle séance">
        <SportEntryForm onSuccess={() => setFormOpen(false)} />
      </Modal>
    </div>
  )
}
