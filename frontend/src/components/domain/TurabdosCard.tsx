// frontend/src/components/domain/TurabdosCard.tsx
//
// Séance en cours du programme de Turabdos. Une seule est affichée : les autres
// sont repliées, celles qui sont terminées rejoignent l'historique. Les textes
// viennent d'un modèle : affichés tels quels, jamais interprétés comme du HTML.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useProgramme } from '@/hooks/useAgents'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatDuration } from '@/utils/format'
import { sessionKey } from '@/utils/programme'
import { SessionChecklist } from './SessionChecklist'
import { INTENSITY_BADGE, INTENSITY_LABELS } from './sportIntensity'

const DAY: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }

export function TurabdosCard() {
  const { sessions, isLoading, isError } = useProgramme()
  const [selected, setSelected] = useState<string | null>(null)
  const today = localIsoDate()

  const current = sessions?.find((session) => sessionKey(session) === selected) ?? sessions?.[0]
  const others = sessions?.filter((session) => session !== current) ?? []

  return (
    <section className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Séance de Turabdos</p>
          {current && (
            <>
              <h2 className="mt-1 break-words text-lg font-semibold text-gray-900">{current.titre}</h2>
              <p className="mt-0.5 text-sm text-gray-500">
                {current.date === today ? "Aujourd'hui" : formatDay(current.date, DAY)}
                {current.date < today && ' (manquée)'} · {formatDuration(current.dureeMin)}{' '}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${INTENSITY_BADGE[current.intensite]}`}>
                  {INTENSITY_LABELS[current.intensite]}
                </span>
              </p>
            </>
          )}
        </div>
        <a
          href="https://claude.ai/projects"
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-brand-700 underline"
        >
          Parler à Turabdos
        </a>
      </div>

      {isLoading && <div className="mt-4 h-24 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger le programme de Turabdos.</p>}
      {sessions === null && (
        <p className="mt-4 text-sm text-gray-600">
          Turabdos n'a encore rien publié. Relie Claude dans{' '}
          <Link to="/integrations" className="font-medium text-brand-700 underline">
            Connexions
          </Link>
          , puis demande-lui un programme.
        </p>
      )}
      {sessions?.length === 0 && (
        <p className="mt-4 text-sm text-gray-600">
          Programme terminé. Demande la suite à Turabdos : il lira tes séries et tes commentaires.
        </p>
      )}

      {current && (
        <div className="mt-5">
          <SessionChecklist key={sessionKey(current)} session={current} />
        </div>
      )}

      {others.length > 0 && (
        <details className="mt-5 border-t border-gray-100 pt-4 text-sm">
          <summary className="cursor-pointer font-medium text-gray-700">Autres séances ({others.length})</summary>
          <ul className="mt-2 divide-y divide-gray-100">
            {others.map((session) => (
              <li key={sessionKey(session)} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words">
                  <span className="text-gray-800">{session.titre}</span>{' '}
                  <span className="text-gray-500">
                    {formatDay(session.date, { weekday: 'short', day: 'numeric', month: 'short' })}
                    {session.date < today && ' · manquée'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(sessionKey(session))}
                  className="shrink-0 font-medium text-brand-700 underline"
                >
                  Ouvrir
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
