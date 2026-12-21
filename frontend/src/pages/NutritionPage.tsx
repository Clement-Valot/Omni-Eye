// frontend/src/pages/NutritionPage.tsx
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
  const { data, isLoading, isError } = useEntries({ domain: 'NUTRITION', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🥗 Nutrition</h1>
        <p className="mt-1 text-sm text-gray-500">Suivi des repas, calories et hydratation</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <NutritionEntryForm />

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
      </div>
    </div>
  )
}
