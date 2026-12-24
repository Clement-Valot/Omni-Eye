// frontend/src/components/domain/ReadingEntryList.tsx
import { useState } from 'react'
import { ReadingEntryForm, type ReadingMetrics } from '@/components/domain/ReadingEntryForm'
import { Modal } from '@/components/ui/Modal'
import { EntryList } from '@/components/domain/EntryList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'

export function asReadingMetrics(metrics: Entry['metrics']): ReadingMetrics | null {
  if (typeof metrics.book === 'string' && typeof metrics.finished === 'boolean') {
    return metrics as unknown as ReadingMetrics
  }
  return null
}

export function ReadingEntryList() {
  const { data, isLoading, isError } = useEntries({ domain: 'READING', limit: 50 })
  const deleteEntry = useDeleteEntry()
  const [editing, setEditing] = useState<Entry | null>(null)

  return (
    <>
      <EntryList
        title="Lectures récentes"
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => deleteEntry.mutate(id)}
        isDeleting={deleteEntry.isPending}
        deleteFailed={deleteEntry.isError}
        onEdit={setEditing}
        emptyLabel="Aucune session de lecture"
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
      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier la lecture">
        {editing && (
          <ReadingEntryForm key={editing.id} entry={editing} onSuccess={() => setEditing(null)} />
        )}
      </Modal>
    </>
  )
}
