// frontend/src/pages/PersonalDevelopmentPage.tsx
//
// Développement personnel + Lecture sur une seule page (décision du
// 2026-12-21). Les entrées gardent leur domaine propre en base (READING vs
// PERSONAL_DEVELOPMENT) : la fusion est purement une question d'affichage,
// réversible sans migration.
import { useState } from 'react'
import { ActivityEntryForm } from '@/components/domain/ActivityEntryForm'
import { PERSONAL_DEVELOPMENT_CONFIG } from '@/components/domain/activityDomains'
import { ReadingEntryForm } from '@/components/domain/ReadingEntryForm'
import { ReadingEntryList } from '@/components/domain/ReadingEntryList'
import { Modal } from '@/components/ui/Modal'
import { DomainTasksCard } from '@/components/domain/DomainTasksCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Tabs } from '@/components/ui/Tabs'
import { ActivityEntryList } from '@/pages/ActivityDomainPage'
import { formatHoursTick, formatDuration, formatNumber } from '@/utils/format'
import { DomainTrends, type TrendDefinition } from '@/components/charts/DomainTrends'
import { summarize } from '@/components/charts/series'
import { useTrends } from '@/hooks/useTrends'
import { localIsoDate } from '@/utils/date'

type EntryKind = 'learning' | 'reading'

const KIND_LABELS: Record<EntryKind, string> = {
  learning: '🧠 Apprentissage',
  reading: '📚 Lecture',
}

const DEVELOPMENT_TRENDS: TrendDefinition[] = [
  {
    domain: 'PERSONAL_DEVELOPMENT',
    title: (unit) => `Temps d'apprentissage par ${unit}`,
    spec: { kind: 'sum', metric: 'durationMin' },
    kind: 'bar',
    seriesLabel: "Temps d'apprentissage",
    formatValue: formatDuration,
    formatTick: formatHoursTick,
  },
  {
    domain: 'READING',
    title: (unit) => `Pages lues par ${unit}`,
    spec: { kind: 'sum', metric: 'pages' },
    kind: 'bar',
    seriesLabel: 'Pages lues',
    formatValue: formatNumber,
  },
  {
    domain: 'PERSONAL_DEVELOPMENT',
    title: (unit) => `Activité LinkedIn par ${unit}`,
    spec: { kind: 'sum', metric: 'interactions' },
    kind: 'bar',
    seriesLabel: 'Publications, commentaires et réactions',
    formatValue: formatNumber,
    optional: true,
  },
  {
    domain: 'PERSONAL_DEVELOPMENT',
    title: (unit) => `Nouvelles relations LinkedIn par ${unit}`,
    spec: { kind: 'sum', metric: 'connections' },
    kind: 'bar',
    seriesLabel: 'Nouvelles relations',
    formatValue: formatNumber,
    optional: true,
  },
]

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

  // Compteurs de l'année : agrégés côté serveur (12 points mensuels), plus de
  // plafond lié au nombre d'entrées rapatriées.
  const year = new Date().getFullYear()
  const yearSpan = { from: `${year}-01-01`, to: localIsoDate(), bucket: 'month' as const }
  const readingYear = useTrends({ ...yearSpan, domain: 'READING' })
  const learningYear = useTrends({ ...yearSpan, domain: 'PERSONAL_DEVELOPMENT' })

  const booksFinished = summarize(readingYear.data?.points ?? [], { kind: 'sum', metric: 'finished' }) ?? 0
  const pagesRead = summarize(readingYear.data?.points ?? [], { kind: 'sum', metric: 'pages' }) ?? 0
  const learningMinutes =
    summarize(learningYear.data?.points ?? [], { kind: 'sum', metric: 'durationMin' }) ?? 0
  const loading = readingYear.isLoading || learningYear.isLoading
  const failed = readingYear.isError || learningYear.isError

  return (
    <div data-accent="PERSONAL_DEVELOPMENT" className="space-y-4">
      <PageHeader
        accent="PERSONAL_DEVELOPMENT"
        title="🧠 Développement personnel"
        subtitle="Compétences, apprentissage et lecture"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      <DomainTasksCard domain="PERSONAL_DEVELOPMENT" />

      <Tabs
        label="Sections de la page Développement personnel"
        tabs={[
          {
            id: 'progres',
            label: 'Progrès',
            render: () => (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <StatCard label={`Apprentissage ${year}`} value={loading ? '…' : failed ? '—' : formatDuration(learningMinutes)} />
                  <StatCard label={`Livres finis ${year}`} value={loading ? '…' : failed ? '—' : String(booksFinished)} />
                  <StatCard label={`Pages lues ${year}`} value={loading ? '…' : failed ? '—' : pagesRead.toLocaleString('fr-FR')} />
                </div>
                <DomainTrends definitions={DEVELOPMENT_TRENDS} />
              </div>
            ),
          },
          { id: 'apprentissage', label: 'Apprentissage', render: () => <ActivityEntryList config={PERSONAL_DEVELOPMENT_CONFIG} /> },
          { id: 'lecture', label: 'Lecture', render: () => <ReadingEntryList /> },
        ]}
      />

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
