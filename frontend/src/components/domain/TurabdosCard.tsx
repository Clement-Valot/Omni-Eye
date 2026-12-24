// frontend/src/components/domain/TurabdosCard.tsx
//
// Dernière publication du coach. Les textes viennent d'un modèle : affichés
// tels quels, jamais interprétés comme du HTML.
import { Link } from 'react-router-dom'
import { useClearTurabdos, useTurabdos } from '@/hooks/useAgents'
import type { Entry } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatDuration } from '@/utils/format'
import { withStatus, type SessionStatus } from '@/utils/programme'
import { INTENSITY_BADGE, INTENSITY_LABELS } from './sportIntensity'

const STATUS_LABELS: Record<SessionStatus, string> = {
  done: 'Faite',
  missed: 'Non enregistrée',
  today: "Aujourd'hui",
  upcoming: '',
}

export function TurabdosCard({ entries }: { entries: Entry[] }) {
  const { data, isLoading, isError } = useTurabdos()
  const clear = useClearTurabdos()

  return (
    <section className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-gray-900">Turabdos, ton coach</h2>
          {data && (
            <p className="text-xs text-gray-500">
              Publié le{' '}
              {new Date(data.publishedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}
            </p>
          )}
        </div>
        <a href="https://claude.ai/projects" target="_blank" rel="noreferrer" className="btn-primary px-3 py-1.5">
          Parler à Turabdos
        </a>
      </div>

      {isLoading && <div className="mt-4 h-24 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger la publication de Turabdos.</p>}
      {data === null && (
        <p className="mt-4 text-sm text-gray-600">
          Turabdos n'a encore rien publié. Relie Claude dans{' '}
          <Link to="/integrations" className="font-medium text-brand-700 underline">
            Connexions
          </Link>
          , puis demande-lui un bilan et un programme.
        </p>
      )}

      {data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">Bilan</h3>
            <p className="mt-2 whitespace-pre-line break-words text-sm text-gray-700">{data.publication.bilan.resume}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-700">
              {data.publication.bilan.points.map((point, index) => (
                <li key={index} className="break-words">
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">Programme</h3>
            <p className="mt-2 break-words text-sm text-gray-700">{data.publication.programme.objectif}</p>
            <ul className="mt-3 divide-y divide-gray-100">
              {withStatus(
                data.publication.programme.seances,
                entries.map((entry) => entry.date),
                localIsoDate(),
              ).map((session, index) => (
                <li key={index}>
                  <details className="py-2" open={session.status === 'today'}>
                    <summary className="cursor-pointer text-sm">
                      <span className="font-medium text-gray-900">{session.titre}</span>{' '}
                      <span className="text-gray-500">
                        {formatDay(session.date, { weekday: 'short', day: 'numeric', month: 'short' })} ·{' '}
                        {formatDuration(session.dureeMin)}
                      </span>{' '}
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${INTENSITY_BADGE[session.intensite]}`}>
                        {INTENSITY_LABELS[session.intensite]}
                      </span>{' '}
                      {STATUS_LABELS[session.status] && (
                        <span
                          className={`text-xs font-medium ${session.status === 'done' ? 'text-emerald-600' : 'text-gray-500'}`}
                        >
                          {STATUS_LABELS[session.status]}
                        </span>
                      )}
                    </summary>
                    <p className="mt-2 whitespace-pre-line break-words pl-4 text-sm text-gray-600">{session.details}</p>
                  </details>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-2">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Effacer le bilan et le programme de Turabdos ?')) clear.mutate()
              }}
              disabled={clear.isPending}
              className="text-xs text-gray-500 underline hover:text-gray-700"
            >
              Effacer
            </button>
            {clear.error && <span className="ml-2 text-xs text-red-600">{clear.error.message}</span>}
          </div>
        </div>
      )}
    </section>
  )
}
