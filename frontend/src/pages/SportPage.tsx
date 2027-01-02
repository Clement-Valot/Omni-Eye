// frontend/src/pages/SportPage.tsx
import { Modal } from '@/components/ui/Modal'
import { DomainTasksCard } from '@/components/domain/DomainTasksCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useState } from 'react'
import { SportEntryForm, type SportMetrics } from '@/components/domain/SportEntryForm'
import { CompletedSession } from '@/components/domain/CompletedSession'
import { INTENSITY_BADGE, INTENSITY_LABELS } from '@/components/domain/sportIntensity'
import { TurabdosCard } from '@/components/domain/TurabdosCard'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntryHistory } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { formatHoursTick, formatDuration, formatNumber } from '@/utils/format'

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

const SPORT_TRENDS: TrendDefinition[] = [
  {
    domain: 'SPORT',
    title: (unit) => `Temps d'activité par ${unit}`,
    spec: { kind: 'sum', metric: 'durationMin' },
    kind: 'bar',
    seriesLabel: "Temps d'activité",
    formatValue: formatDuration,
    formatTick: formatHoursTick,
  },
  {
    domain: 'SPORT',
    title: (unit) => `Séances par ${unit}`,
    spec: { kind: 'count' },
    kind: 'bar',
    seriesLabel: 'Séances',
    formatValue: formatNumber,
  },
]

export function SportPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const history = useEntryHistory('SPORT')
  const deleteEntry = useDeleteEntry()

  return (
    <div data-accent="SPORT" className="space-y-4">
      <PageHeader
        accent="SPORT"
        title="🏃 Sport"
        subtitle="Suivi des séances d'activité physique"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTasksCard domain="SPORT" />

      <Tabs
        label="Sections de la page Sport"
        tabs={[
          { id: 'programme', label: 'Programme', render: () => <TurabdosCard /> },
          { id: 'progres', label: 'Progrès', render: () => <DomainTrends definitions={SPORT_TRENDS} /> },
          {
            id: 'seances',
            label: 'Séances',
            render: () => (
              <EntryList
                title="Séances récentes"
                initialCount={5}
                renderDetails={(entry) => <CompletedSession entry={entry} />}
                entries={history.data}
                isLoading={history.isLoading}
                isError={history.isError && !history.data}
                onLoadMore={history.hasNextPage ? () => void history.fetchNextPage() : undefined}
                isLoadingMore={history.isFetchingNextPage}
                onDelete={(id) => deleteEntry.mutate(id)}
                isDeleting={deleteEntry.isPending}
                deleteFailed={deleteEntry.isError}
                onEdit={setEditing}
                emptyLabel="Aucune séance enregistrée"
                renderPrimary={(entry) => asSportMetrics(entry.metrics)?.activity ?? '—'}
                renderSecondary={(entry) => {
                  const metrics = asSportMetrics(entry.metrics)
                  return (
                    <>
                      {formatDay(entry.date)}
                      {metrics && ` · ${metrics.durationMin} min`}
                      {metrics?.distanceKm !== undefined && ` · ${formatNumber(metrics.distanceKm)} km`}
                      {metrics?.averageHr !== undefined && ` · ${metrics.averageHr} bpm`}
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
            ),
          },
        ]}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouvelle séance">
        <SportEntryForm onSuccess={() => setFormOpen(false)} />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier la séance">
        {editing && (
          <SportEntryForm key={editing.id} entry={editing} onSuccess={() => setEditing(null)} />
        )}
      </Modal>
    </div>
  )
}
