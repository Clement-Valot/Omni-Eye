// frontend/src/components/domain/WatchLibraryCard.tsx
//
// Films et séries de la dernière sauvegarde TV Time importée.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useWatchLibrary } from '@/hooks/useIntegrations'
import type { WatchLibrary } from '@/types'
import { formatDay } from '@/utils/date'

const TABS = { series: 'Séries', movies: 'Films vus', toWatch: 'À voir' } as const
type Tab = keyof typeof TABS
const PREVIEW = 10

interface Row {
  id: number
  type: 'movie' | 'tv'
  title?: string
  detail: string
  date?: string
}

function rowsOf(library: WatchLibrary, tab: Tab): Row[] {
  if (tab === 'series') {
    return library.series.map((s) => ({ ...s, type: 'tv', detail: `Saison ${s.season}, épisode ${s.episode}` }))
  }
  if (tab === 'movies') return library.movies.map((m) => ({ ...m, type: 'movie', detail: '' }))
  return library.toWatch.map((w) => ({ ...w, detail: w.type === 'tv' ? 'Série' : 'Film' }))
}

// Les plus récents d'abord, puis les titres sans date par ordre alphabétique.
function compare(a: Row, b: Row): number {
  return (b.date ?? '').localeCompare(a.date ?? '') || (a.title ?? '\uffff').localeCompare(b.title ?? '\uffff', 'fr')
}

export function WatchLibraryCard() {
  const { data: library, isError } = useWatchLibrary()
  const [tab, setTab] = useState<Tab>('series')
  const [expanded, setExpanded] = useState(false)
  if (isError) return <p className="text-sm text-red-600">Impossible de charger tes films et séries.</p>
  if (library === undefined) return <div className="h-64 animate-pulse rounded-xl bg-gray-100" />
  if (library === null) {
    return (
      <p className="rounded-xl bg-surface p-5 text-sm text-gray-600 shadow-sm ring-1 ring-gray-100">
        Aucun film ni série. Importe ta sauvegarde TV Time dans{' '}
        <Link to="/integrations" className="font-medium text-brand-700 underline">
          Connexions
        </Link>
        .
      </p>
    )
  }

  const rows = rowsOf(library, tab).sort(compare)
  const visible = expanded ? rows : rows.slice(0, PREVIEW)

  return (
    <section className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">Films et séries</h2>
      <div role="radiogroup" aria-label="Liste affichée" className="inline-flex rounded-lg bg-gray-100 p-1">
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={tab === key}
            onClick={() => {
              setTab(key)
              setExpanded(false)
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === key ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {TABS[key]} ({library[key].length})
          </button>
        ))}
      </div>
      {rows.length === 0 && <p className="py-6 text-center text-sm text-gray-400">Rien dans cette liste</p>}
      <ul className="mt-3 divide-y divide-gray-100">
        {visible.map((row) => {
          const detail = [row.detail, row.date && `vu le ${formatDay(row.date)}`].filter(Boolean).join(' · ')
          return (
            <li key={`${row.type}:${row.id}`} className="py-2.5">
              <a
                href={`https://www.themoviedb.org/${row.type}/${row.id}?language=fr-FR`}
                target="_blank"
                rel="noreferrer"
                className="break-words text-sm font-medium text-gray-800 hover:underline"
              >
                {row.title ?? `Titre inconnu (TMDB ${row.id})`}
              </a>
              {detail && <p className="text-xs text-gray-500">{detail}</p>}
            </li>
          )
        })}
      </ul>
      {rows.length > PREVIEW && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-3 text-sm font-medium text-brand-700 underline"
        >
          {expanded ? 'Réduire' : `Voir les ${rows.length} titres`}
        </button>
      )}
    </section>
  )
}
