// frontend/src/pages/ActivityDomainPage.tsx
import { useState } from 'react'
import { ActivityEntryForm } from '@/components/domain/ActivityEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { asActivityMetrics, type ActivityDomainConfig } from '@/components/domain/activityDomains'
import { WatchLibraryCard } from '@/components/domain/WatchLibraryCard'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import { QUIET_SOURCES, type Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { formatCurrency, formatHoursTick, formatDuration, formatNumber } from '@/utils/format'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

// Temps passé pour tous les domaines « activité », plus une courbe pour le
// champ propre au domaine (note moyenne des loisirs, dépenses appartement).
export function activityTrends(config: ActivityDomainConfig): TrendDefinition[] {
  const definitions: TrendDefinition[] = [
    {
      domain: config.domain,
      title: (unit) => `Temps passé par ${unit}`,
      spec: { kind: 'sum', metric: 'durationMin' },
      kind: 'bar',
      seriesLabel: 'Temps passé',
      formatValue: formatDuration,
    formatTick: formatHoursTick,
    },
  ]
  if (config.extra === 'rating') {
    definitions.push({
      domain: config.domain,
      title: (unit) => `Plaisir moyen par ${unit}`,
      spec: { kind: 'avg', metric: 'rating' },
      kind: 'line',
      seriesLabel: 'Plaisir',
      formatValue: (v) => `${formatNumber(v)} / 5`,
      yDomain: [1, 5],
    })
    const imported = (metric: string, label: string, formatValue: (v: number) => string): TrendDefinition => ({
      domain: config.domain,
      title: (unit) => `${label} par ${unit}`,
      spec: { kind: 'sum', metric },
      kind: 'bar',
      seriesLabel: label,
      formatValue,
      optional: true,
    })
    definitions.push(
      imported('videos', 'Vidéos YouTube', formatNumber),
      imported('tracks', 'Morceaux YouTube Music', formatNumber),
      imported('messages', 'Messages Discord', formatNumber),
      imported('cost', 'Achats Amazon', (v) => formatCurrency(v, 'EUR')),
    )
  } else if (config.extra === 'cost') {
    definitions.push({
      domain: config.domain,
      title: (unit) => `Dépenses par ${unit}`,
      spec: { kind: 'sum', metric: 'cost' },
      kind: 'bar',
      seriesLabel: 'Dépenses',
      formatValue: (v) => formatCurrency(v, 'EUR'),
    })
    definitions.push({
      domain: config.domain,
      title: (unit) => `Électricité par ${unit}`,
      spec: { kind: 'sum', metric: 'energyKwh' },
      kind: 'bar',
      seriesLabel: 'Électricité',
      formatValue: (v) => `${formatNumber(v)} kWh`,
    })
    definitions.push(
      {
        domain: config.domain,
        title: (unit) => `Température moyenne par ${unit}`,
        spec: { kind: 'avg', metric: 'temperatureC' },
        kind: 'line',
        seriesLabel: 'Température',
        formatValue: (v) => `${formatNumber(v)} °C`,
        yDomain: ['auto', 'auto'],
        optional: true,
      },
      {
        domain: config.domain,
        title: (unit) => `Humidité moyenne par ${unit}`,
        spec: { kind: 'avg', metric: 'humidityPct' },
        kind: 'line',
        seriesLabel: 'Humidité',
        formatValue: (v) => `${formatNumber(v)} %`,
        yDomain: ['auto', 'auto'],
        optional: true,
      },
      {
        domain: config.domain,
        title: (unit) => `Cycles de lave-vaisselle par ${unit}`,
        spec: { kind: 'sum', metric: 'cycles' },
        kind: 'bar',
        seriesLabel: 'Cycles',
        formatValue: formatNumber,
        optional: true,
      },
    )
  } else {
    definitions.push({
      domain: config.domain,
      title: (unit) => `Sessions par ${unit}`,
      spec: { kind: 'count' },
      kind: 'bar',
      seriesLabel: 'Sessions',
      formatValue: formatNumber,
    })
  }
  return definitions
}

// Liste réutilisée telle quelle par la page Développement (fusionnée avec Lecture).
export function ActivityEntryList({ config }: { config: ActivityDomainConfig }) {
  // Un relevé par jour noierait le reste : ces sources ne sont que dans les courbes.
  const { data, isLoading, isError } = useEntries({ domain: config.domain, limit: 50, excludeSource: QUIET_SOURCES.join(',') })
  const deleteEntry = useDeleteEntry()
  const [editing, setEditing] = useState<Entry | null>(null)

  return (
    <>
      <EntryList
        title={config.listTitle}
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => deleteEntry.mutate(id)}
        isDeleting={deleteEntry.isPending}
        deleteFailed={deleteEntry.isError}
        onEdit={setEditing}
        emptyLabel={config.emptyLabel}
        renderPrimary={(entry) => asActivityMetrics(entry.metrics)?.activity ?? '—'}
        renderSecondary={(entry) => {
          const m = asActivityMetrics(entry.metrics)
          const parts = [formatDay(entry.date)]
          if (m?.durationMin !== undefined) parts.push(formatDuration(m.durationMin))
          if (m?.cycleMin !== undefined) parts.push(formatDuration(m.cycleMin))
          if (m?.commits !== undefined) parts.push(`${m.commits} commit${m.commits > 1 ? 's' : ''}`)
          if (m?.rating !== undefined) parts.push(`${'★'.repeat(m.rating)}${'☆'.repeat(5 - m.rating)}`)
          if (m?.cost !== undefined) parts.push(euro.format(m.cost))
          return parts.join(' · ')
        }}
        renderBadge={(entry) => {
          const m = asActivityMetrics(entry.metrics)
          if (!m) return null
          return (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                config.categoryBadges[m.category] ?? 'bg-gray-100 text-gray-600'
              }`}
            >
              {config.categories[m.category] ?? m.category}
            </span>
          )
        }}
      />
      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier l'entrée">
        {editing && (
          <ActivityEntryForm
            key={editing.id}
            config={config}
            entry={editing}
            onSuccess={() => setEditing(null)}
          />
        )}
      </Modal>
    </>
  )
}

export function ActivityDomainPage({ config }: { config: ActivityDomainConfig }) {
  const [formOpen, setFormOpen] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        accent={config.domain}
        title={`${config.icon} ${config.title}`}
        subtitle={config.subtitle}
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTrends definitions={activityTrends(config)} />

      {config.domain === 'LEISURE' && <WatchLibraryCard />}

      <ActivityEntryList config={config} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={config.formTitle}>
        <ActivityEntryForm config={config} onSuccess={() => setFormOpen(false)} />
      </Modal>
    </div>
  )
}
