// frontend/src/pages/NutritionPage.tsx
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useState } from 'react'
import { NutritionEntryForm, type NutritionMetrics } from '@/components/domain/NutritionEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { formatNumber } from '@/utils/format'

function asNutritionMetrics(metrics: Entry['metrics']): NutritionMetrics | null {
  if (typeof metrics.meal === 'string') {
    return metrics as unknown as NutritionMetrics
  }
  return null
}

const NUTRITION_TRENDS: TrendDefinition[] = [
  {
    domain: 'NUTRITION',
    title: (unit) => `Calories par ${unit}`,
    spec: { kind: 'sum', metric: 'calories' },
    kind: 'bar',
    seriesLabel: 'Calories',
    formatValue: (v) => `${formatNumber(Math.round(v))} kcal`,
  },
  {
    domain: 'NUTRITION',
    title: (unit) => `Verres d'eau par ${unit}`,
    spec: { kind: 'sum', metric: 'waterGlasses' },
    kind: 'bar',
    seriesLabel: "Verres d'eau",
    formatValue: formatNumber,
  },
]

export function NutritionPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const { data, isLoading, isError } = useEntries({ domain: 'NUTRITION', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <PageHeader
        accent="NUTRITION"
        title="🥗 Nutrition"
        subtitle="Suivi des repas, calories et hydratation"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTrends definitions={NUTRITION_TRENDS} defaultRange="30d" />

      <EntryList
        title="Prises récentes"
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => deleteEntry.mutate(id)}
        isDeleting={deleteEntry.isPending}
        deleteFailed={deleteEntry.isError}
        onEdit={setEditing}
        emptyLabel="Aucune prise enregistrée"
        renderPrimary={(entry) => asNutritionMetrics(entry.metrics)?.meal ?? '—'}
        renderSecondary={(entry) => {
          const metrics = asNutritionMetrics(entry.metrics)
          const parts = [formatDay(entry.date)]
          if (metrics?.calories !== undefined) parts.push(`${metrics.calories} kcal`)
          if (metrics?.waterGlasses !== undefined) parts.push(`${metrics.waterGlasses} verre(s) d'eau`)
          return parts.join(' · ')
        }}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouveau repas">
        <NutritionEntryForm onSuccess={() => setFormOpen(false)} />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier le repas">
        {editing && (
          <NutritionEntryForm key={editing.id} entry={editing} onSuccess={() => setEditing(null)} />
        )}
      </Modal>
    </div>
  )
}
