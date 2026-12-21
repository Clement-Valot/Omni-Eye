// frontend/src/pages/PersonalDevelopmentPage.tsx
//
// Développement personnel + Lecture sur une seule page (décision du
// 2026-12-21). Les entrées gardent leur domaine propre en base (READING vs
// PERSONAL_DEVELOPMENT) : la fusion est purement une question d'affichage,
// réversible sans migration.
import { useState } from 'react'
import { ActivityEntryForm } from '@/components/domain/ActivityEntryForm'
import { PERSONAL_DEVELOPMENT_CONFIG, asActivityMetrics } from '@/components/domain/activityDomains'
import { ReadingEntryForm } from '@/components/domain/ReadingEntryForm'
import { ReadingEntryList, asReadingMetrics } from '@/components/domain/ReadingEntryList'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { ActivityEntryList, formatDuration } from '@/pages/ActivityDomainPage'
import { useEntries } from '@/hooks/useEntries'

type EntryKind = 'learning' | 'reading'

const KIND_LABELS: Record<EntryKind, string> = {
  learning: '🧠 Apprentissage',
  reading: '📚 Lecture',
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

export function PersonalDevelopmentPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [kind, setKind] = useState<EntryKind>('learning')

  // Compteurs annuels. Plafond de 500 entrées par domaine et par an : assumé
  // pour un usage perso, un endpoint d'agrégation viendra avec les graphiques.
  const year = new Date().getFullYear()
  const range = { from: `${year}-01-01`, to: `${year}-12-31`, limit: 500 }
  const readingYear = useEntries({ domain: 'READING', ...range })
  const learningYear = useEntries({ domain: 'PERSONAL_DEVELOPMENT', ...range })

  const reading = (readingYear.data?.data ?? []).map((e) => asReadingMetrics(e.metrics))
  const booksFinished = reading.filter((m) => m?.finished).length
  const pagesRead = reading.reduce((sum, m) => sum + (m?.pages ?? 0), 0)
  const learningMinutes = (learningYear.data?.data ?? []).reduce(
    (sum, e) => sum + (asActivityMetrics(e.metrics)?.durationMin ?? 0),
    0,
  )
  const loading = readingYear.isLoading || learningYear.isLoading

  return (
    <div className="space-y-6">
      <PageHeader
        title="🧠 Développement personnel"
        subtitle="Compétences, apprentissage et lecture"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label={`Apprentissage ${year}`} value={loading ? '…' : formatDuration(learningMinutes)} />
        <StatCard label={`Livres finis ${year}`} value={loading ? '…' : String(booksFinished)} />
        <StatCard label={`Pages lues ${year}`} value={loading ? '…' : pagesRead.toLocaleString('fr-FR')} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ActivityEntryList config={PERSONAL_DEVELOPMENT_CONFIG} />
        <ReadingEntryList />
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouvelle entrée">
        <div role="radiogroup" aria-label="Type d'entrée" className="mb-4 flex rounded-lg bg-gray-100 p-1">
          {(Object.keys(KIND_LABELS) as EntryKind[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-colors ${
                kind === k ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {KIND_LABELS[k]}
            </button>
          ))}
        </div>
        {kind === 'learning' ? (
          <ActivityEntryForm config={PERSONAL_DEVELOPMENT_CONFIG} onSuccess={() => setFormOpen(false)} />
        ) : (
          <ReadingEntryForm onSuccess={() => setFormOpen(false)} />
        )}
      </Modal>
    </div>
  )
}
