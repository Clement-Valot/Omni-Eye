// frontend/src/pages/ActivityDomainPage.tsx
import { useState } from 'react'
import { ActivityEntryForm } from '@/components/domain/ActivityEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { asActivityMetrics, type ActivityDomainConfig } from '@/components/domain/activityDomains'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import { formatDay } from '@/utils/date'

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })

export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const rest = min % 60
  return rest === 0 ? `${h} h` : `${h} h ${rest}`
}

// Liste réutilisée telle quelle par la page Développement (fusionnée avec Lecture).
export function ActivityEntryList({ config }: { config: ActivityDomainConfig }) {
  const { data, isLoading, isError } = useEntries({ domain: config.domain, limit: 50 })
  const deleteEntry = useDeleteEntry()

  return (
    <EntryList
      title={config.listTitle}
      entries={data?.data}
      isLoading={isLoading}
      isError={isError}
      onDelete={(id) => void deleteEntry.mutateAsync(id)}
      isDeleting={deleteEntry.isPending}
      emptyLabel={config.emptyLabel}
      renderPrimary={(entry) => asActivityMetrics(entry.metrics)?.activity ?? '—'}
      renderSecondary={(entry) => {
        const m = asActivityMetrics(entry.metrics)
        const parts = [formatDay(entry.date)]
        if (m?.durationMin !== undefined) parts.push(formatDuration(m.durationMin))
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
  )
}

export function ActivityDomainPage({ config }: { config: ActivityDomainConfig }) {
  const [formOpen, setFormOpen] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${config.icon} ${config.title}`}
        subtitle={config.subtitle}
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <ActivityEntryList config={config} />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={config.formTitle}>
        <ActivityEntryForm config={config} onSuccess={() => setFormOpen(false)} />
      </Modal>
    </div>
  )
}
