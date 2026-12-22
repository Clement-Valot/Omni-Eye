// frontend/src/pages/HealthPage.tsx
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useState } from 'react'
import { HealthEntryForm, type HealthMetrics } from '@/components/domain/HealthEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { formatNumber } from '@/utils/format'
import { healthSummary } from '@/utils/health'

const ENERGY_LABELS: Record<number, string> = {
  1: 'Très faible',
  2: 'Faible',
  3: 'Correcte',
  4: 'Bonne',
  5: 'Excellente',
}

const ENERGY_BADGE: Record<number, string> = {
  1: 'bg-red-100 text-red-700',
  2: 'bg-amber-100 text-amber-700',
  3: 'bg-gray-100 text-gray-600',
  4: 'bg-lime-100 text-lime-700',
  5: 'bg-emerald-100 text-emerald-700',
}

const HEALTH_TRENDS: TrendDefinition[] = [
  {
    domain: 'HEALTH',
    title: (unit) => `Sommeil moyen par ${unit}`,
    spec: { kind: 'avg', metric: 'sleepHours' },
    kind: 'line',
    seriesLabel: 'Sommeil',
    formatValue: (v) => `${formatNumber(v)} h`,
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Énergie moyenne par ${unit}`,
    spec: { kind: 'avg', metric: 'energyLevel' },
    kind: 'line',
    seriesLabel: 'Énergie',
    formatValue: (v) => `${formatNumber(v)} / 5`,
    yDomain: [1, 5],
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Poids moyen par ${unit}`,
    spec: { kind: 'avg', metric: 'weightKg' },
    kind: 'line',
    seriesLabel: 'Poids',
    formatValue: (v) => `${formatNumber(v)} kg`,
    // L'axe suit les valeurs : partir de zéro écraserait les variations.
    yDomain: ['auto', 'auto'],
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Pas par ${unit}`,
    spec: { kind: 'sum', metric: 'steps' },
    kind: 'bar',
    seriesLabel: 'Pas',
    formatValue: (v) => `${formatNumber(v)} pas`,
  },
]

export function HealthPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const { data, isLoading, isError } = useEntries({ domain: 'HEALTH', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <PageHeader
        accent="HEALTH"
        title="❤️ Santé"
        subtitle="Suivi du sommeil, de l'énergie, du poids et de l'activité"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTrends definitions={HEALTH_TRENDS} defaultRange="30d" />

      <EntryList
        title="Entrées récentes"
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => void deleteEntry.mutateAsync(id)}
        isDeleting={deleteEntry.isPending}
        onEdit={setEditing}
        emptyLabel="Aucune entrée enregistrée"
        renderPrimary={(entry) => healthSummary(entry.metrics) || '—'}
        renderSecondary={(entry) => formatDay(entry.date)}
        renderBadge={(entry) => {
          const metrics = entry.metrics as HealthMetrics
          if (metrics.energyLevel === undefined) return null
          return (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                ENERGY_BADGE[metrics.energyLevel] ?? 'bg-gray-100 text-gray-600'
              }`}
            >
              {ENERGY_LABELS[metrics.energyLevel] ?? metrics.energyLevel}
            </span>
          )
        }}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouvelle entrée santé">
        <HealthEntryForm onSuccess={() => setFormOpen(false)} />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier l'entrée santé">
        {editing && (
          <HealthEntryForm key={editing.id} entry={editing} onSuccess={() => setEditing(null)} />
        )}
      </Modal>
    </div>
  )
}
