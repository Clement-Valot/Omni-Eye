// frontend/src/pages/HealthPage.tsx
import { Modal } from '@/components/ui/Modal'
import { DomainTasksCard } from '@/components/domain/DomainTasksCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { useState } from 'react'
import { HealthEntryForm, type HealthMetrics } from '@/components/domain/HealthEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { formatNumber } from '@/utils/format'
import type { TrendRange } from '@/utils/trendRange'
import { healthDetails, healthSummary } from '@/utils/health'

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

const RECOVERY_TRENDS: TrendDefinition[] = [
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
    title: (unit) => `Body battery au plus haut par ${unit}`,
    spec: { kind: 'avg', metric: 'bodyBatteryMax' },
    kind: 'line',
    seriesLabel: 'Body battery',
    formatValue: (v) => `${formatNumber(v)} / 100`,
    yDomain: [0, 100],
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Stress moyen par ${unit}`,
    spec: { kind: 'avg', metric: 'stress' },
    kind: 'line',
    seriesLabel: 'Stress',
    formatValue: (v) => `${formatNumber(v)} / 100`,
    yDomain: [0, 100],
  },
]

const ACTIVITY_TRENDS: TrendDefinition[] = [
  {
    domain: 'HEALTH',
    title: (unit) => `Pas par ${unit}`,
    spec: { kind: 'sum', metric: 'steps' },
    kind: 'bar',
    seriesLabel: 'Pas',
    formatValue: (v) => `${formatNumber(v)} pas`,
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Minutes intensives par ${unit}`,
    spec: { kind: 'sum', metric: 'intensityMinutes' },
    kind: 'bar',
    seriesLabel: 'Minutes intensives',
    formatValue: (v) => `${formatNumber(v)} min`,
  },
  {
    domain: 'HEALTH',
    title: (unit) => `Calories brûlées par ${unit}`,
    spec: { kind: 'sum', metric: 'caloriesBurned' },
    kind: 'bar',
    seriesLabel: 'Calories',
    formatValue: (v) => `${formatNumber(v)} kcal`,
  },
]

const BODY_TRENDS: TrendDefinition[] = [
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
    title: (unit) => `Fréquence cardiaque au repos par ${unit}`,
    spec: { kind: 'avg', metric: 'restingHr' },
    kind: 'line',
    seriesLabel: 'Repos',
    formatValue: (v) => `${formatNumber(v)} bpm`,
    yDomain: ['auto', 'auto'],
  },
]

export function HealthPage() {
  const [range, setRange] = useState<TrendRange>('30d')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  const { data, isLoading, isError } = useEntries({ domain: 'HEALTH', limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <div data-accent="HEALTH" className="space-y-4">
      <PageHeader
        accent="HEALTH"
        title="❤️ Santé"
        subtitle="Suivi du sommeil, de la récupération, du poids et de l'activité"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTasksCard domain="HEALTH" />

      <Tabs
        label="Sections de la page Santé"
        tabs={[
          { id: 'recuperation', label: 'Récupération', render: () => <DomainTrends definitions={RECOVERY_TRENDS} defaultRange={range} onRangeChange={setRange} /> },
          { id: 'activite', label: 'Activité', render: () => <DomainTrends definitions={ACTIVITY_TRENDS} defaultRange={range} onRangeChange={setRange} /> },
          { id: 'corps', label: 'Corps', render: () => <DomainTrends definitions={BODY_TRENDS} defaultRange={range} onRangeChange={setRange} /> },
          {
            id: 'entrees',
            label: 'Entrées',
            render: () => (
              <EntryList
                title="Entrées récentes"
                entries={data?.data}
                isLoading={isLoading}
                isError={isError}
                onDelete={(id) => deleteEntry.mutate(id)}
                isDeleting={deleteEntry.isPending}
                deleteFailed={deleteEntry.isError}
                onEdit={setEditing}
                emptyLabel="Aucune entrée enregistrée"
                renderPrimary={(entry) => healthSummary(entry.metrics) || healthDetails(entry.metrics) || '—'}
                renderSecondary={(entry) =>
                  [formatDay(entry.date), healthDetails(entry.metrics)].filter(Boolean).join(' · ')
                }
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
            ),
          },
        ]}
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
