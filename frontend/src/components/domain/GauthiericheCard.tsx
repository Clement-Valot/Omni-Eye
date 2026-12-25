// frontend/src/components/domain/GauthiericheCard.tsx
//
// Toutes les actions de Gauthiériche à cocher ; les terminées sont repliées. Les
// textes viennent d'un modèle : affichés tels quels, jamais interprétés comme du HTML.
import { Link } from 'react-router-dom'
import { useFinancePlan, useReopenAction } from '@/hooks/useAgents'
import type { FinishedAction } from '@/types'
import { actionKey } from '@/utils/agentActions'
import { formatDay, localIsoDate } from '@/utils/date'
import { ActionChecklist } from './ActionChecklist'

function FinishedActions({ actions }: { actions: FinishedAction[] }) {
  const reopen = useReopenAction('gauthieriche')
  return (
    <>
      {reopen.error && (
        <p role="alert" className="mt-2 text-red-600">
          {reopen.error.message}
        </p>
      )}
      <ul className="mt-2 divide-y divide-gray-100">
        {actions.map((action) => (
          <li key={action.id} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0 break-words">
              <span className="text-gray-800">{action.titre}</span>{' '}
              <span className="text-gray-500">
                {formatDay(action.date, { day: 'numeric', month: 'short' })} · {action.etapes.filter((step) => step.fait).length}/
                {action.etapes.length}
              </span>
              {action.commentaire && <p className="mt-0.5 whitespace-pre-line text-gray-600">{action.commentaire}</p>}
            </div>
            <button
              type="button"
              onClick={() => reopen.mutate(action.id)}
              disabled={reopen.isPending}
              className="shrink-0 font-medium text-brand-700 underline"
            >
              Rouvrir
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function GauthiericheCard() {
  const { actions, finished, isLoading, isError } = useFinancePlan()

  return (
    <section className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">Actions de Gauthiériche</h2>
        <a
          href="https://claude.ai/projects"
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-brand-700 underline"
        >
          Parler à Gauthiériche
        </a>
      </div>

      {isLoading && <div className="mt-4 h-24 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger les actions de Gauthiériche.</p>}
      {actions === null && (
        <p className="mt-4 text-sm text-gray-600">
          Gauthiériche n'a encore rien publié. Relie Claude dans{' '}
          <Link to="/integrations" className="font-medium text-brand-700 underline">
            Connexions
          </Link>
          , puis demande-lui un plan.
        </p>
      )}
      {actions?.length === 0 && <p className="mt-4 text-sm text-gray-600">Aucune action en cours.</p>}

      {actions && actions.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-100">
          {actions.map((action) => (
            <li key={actionKey(action)} className="py-4">
              <h3 className="break-words font-semibold text-gray-900">{action.titre}</h3>
              {action.echeance && (
                <p className="mt-0.5 text-sm text-gray-500">
                  Avant le {formatDay(action.echeance, { day: 'numeric', month: 'long', year: 'numeric' })}
                  {action.echeance < localIsoDate() && ' (dépassé)'}
                </p>
              )}
              <div className="mt-2">
                <ActionChecklist
                  agent="gauthieriche"
                  agentName="Gauthiériche"
                  action={action}
                  commentPlaceholder="Montant obtenu, blocage, raison d'un refus…"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {finished.length > 0 && (
        <details className="border-t border-gray-100 pt-4 text-sm">
          <summary className="cursor-pointer font-medium text-gray-700">Actions terminées ({finished.length})</summary>
          <FinishedActions actions={finished} />
        </details>
      )}
    </section>
  )
}
