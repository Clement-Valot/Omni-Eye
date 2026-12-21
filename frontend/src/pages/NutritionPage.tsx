// frontend/src/pages/NutritionPage.tsx
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useState } from 'react'
import { NutritionEntryForm, type NutritionMetrics } from '@/components/domain/NutritionEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'

function asNutritionMetrics(metrics: Entry['metrics']): NutritionMetrics | null {
  if (typeof metrics.meal === 'string') {
    return metrics as unknown as NutritionMetrics
  }
  return null
}

export function NutritionPage() {
  const [formOpen, setFormOpen] = useState(false)
  const { data, isLoading, isError } = useEntries({ domain: 'NUTRITION', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <PageHeader
        title="🥗 Nutrition"
        subtitle="Suivi des repas, calories et hydratation"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <EntryList
        title="Prises récentes"
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => void deleteEntry.mutateAsync(id)}
        isDeleting={deleteEntry.isPending}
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
    </div>
  )
}
