// frontend/src/components/domain/GauthiericheCard.tsx
//
// Action en cours proposée par Gauthiériche. Le reste (autres actions, budget,
// projection, actions terminées) est replié. Les textes viennent d'un modèle :
// affichés tels quels, jamais interprétés comme du HTML.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useBudget, useFinancePlan, useReopenAction } from '@/hooks/useAgents'
import type { BudgetTracking, FinishedAction, Projection } from '@/types'
import { actionKey, projectedCapital, projectionYears } from '@/utils/agentActions'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency, formatNumber } from '@/utils/format'
import { ActionChecklist } from './ActionChecklist'

const SECTION = 'border-t border-gray-100 pt-4 text-sm'
const SUMMARY = 'cursor-pointer font-medium text-gray-700'
const round = (value: number, currency: string): string => formatCurrency(Math.round(value), currency).replace(/[,.]00(?=\D*$)/, '')

function Budget({ budget }: { budget: BudgetTracking }) {
  const month = formatDay(`${budget.mois}-01`, { month: 'long', year: 'numeric' })
  const isCurrent = budget.mois === localIsoDate().slice(0, 7)
  return (
    <div className="mt-3 space-y-3">
      <p className="text-gray-500">
        Dépenses de {month}
        {!isCurrent && ', dernier mois reçu de ta banque'}
      </p>
      <ul className="space-y-3">
        {budget.categories.map(({ nom, plafond, depense }) => {
          const isOver = depense > plafond
          const share = plafond > 0 ? Math.min(100, Math.max(0, (depense / plafond) * 100)) : isOver ? 100 : 0
          return (
            <li key={nom}>
              <div className="flex flex-wrap justify-between gap-x-3">
                <span className="min-w-0 break-words text-gray-800">{nom}</span>
                <span className="tabular-nums text-gray-600">
                  {round(depense, budget.devise)} / {round(plafond, budget.devise)}
                  {isOver && <span className="font-medium text-red-600"> · dépassé</span>}
                </span>
              </div>
              <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
                <div className={`h-full rounded-full ${isOver ? 'bg-red-600' : 'bg-brand-600'}`} style={{ width: `${share}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
      {budget.nonClasse > 0 && (
        <p className="text-gray-500">Non classé : {round(budget.nonClasse, budget.devise)}</p>
      )}
    </div>
  )
}

function ProjectionTable({ projection }: { projection: Projection }) {
  const years = projectionYears(projection)
  // Téléphone : une échéance sur deux, la dernière toujours visible.
  const visibility = (index: number): string => ((years.length - 1 - index) % 2 === 1 ? 'hidden sm:table-cell' : '')
  return (
    <div className="mt-3 space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="text-xs text-gray-500">
            <tr>
              <th scope="col" className="py-1 pr-4 font-medium">
                Scénario
              </th>
              {years.map((year, index) => (
                <th key={year} scope="col" className={`whitespace-nowrap py-1 pl-4 text-right font-medium ${visibility(index)}`}>
                  {year} an{year > 1 && 's'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {projection.scenarios.map((scenario) => (
              <tr key={scenario.nom}>
                <th scope="row" className="py-2 pr-4 font-normal">
                  <span className="font-medium text-gray-800">{scenario.nom}</span>
                  <span className="block text-xs text-gray-500">
                    {round(scenario.versementMensuel, projection.devise)} par mois à {formatNumber(scenario.rendementAnnuelPct)} %
                  </span>
                </th>
                {years.map((year, index) => (
                  <td key={year} className={`whitespace-nowrap py-2 pl-4 text-right tabular-nums text-gray-900 ${visibility(index)}`}>
                    {round(
                      projectedCapital(projection.capitalDepart, scenario.versementMensuel, scenario.rendementAnnuelPct, year),
                      projection.devise,
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-1 text-gray-600">
        {projection.scenarios.map((scenario) => (
          <li key={scenario.nom} className="break-words">
            {scenario.nom} : {scenario.hypothese}
          </li>
        ))}
      </ul>
      <p className="text-xs text-gray-500">
        Départ : {round(projection.capitalDepart, projection.devise)}. Calcul à rendement constant, avant impôts et inflation :
        une hypothèse, pas une promesse.
      </p>
    </div>
  )
}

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
  const { actions, finished, plan, isLoading, isError } = useFinancePlan()
  const budget = useBudget(plan?.budget !== undefined)
  const [selected, setSelected] = useState<string | null>(null)

  const current = actions?.find((action) => actionKey(action) === selected) ?? actions?.[0]
  const others = actions?.filter((action) => action !== current) ?? []

  return (
    <section className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Action de Gauthiériche</p>
          {current && (
            <>
              <h2 className="mt-1 break-words text-lg font-semibold text-gray-900">{current.titre}</h2>
              {current.echeance && (
                <p className="mt-0.5 text-sm text-gray-500">
                  Avant le {formatDay(current.echeance, { day: 'numeric', month: 'long', year: 'numeric' })}
                  {current.echeance < localIsoDate() && ' (dépassé)'}
                </p>
              )}
            </>
          )}
        </div>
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
          , puis demande-lui un budget.
        </p>
      )}
      {actions?.length === 0 && <p className="mt-4 text-sm text-gray-600">Aucune action en cours.</p>}

      {current && (
        <div className="mt-4">
          <ActionChecklist
            key={actionKey(current)}
            agent="gauthieriche"
            agentName="Gauthiériche"
            action={current}
            commentPlaceholder="Montant obtenu, blocage, raison d'un refus…"
          />
        </div>
      )}

      <div className="mt-5 space-y-4 empty:hidden">
        {others.length > 0 && (
          <details className={SECTION}>
            <summary className={SUMMARY}>Autres actions ({others.length})</summary>
            <ul className="mt-2 divide-y divide-gray-100">
              {others.map((action) => (
                <li key={actionKey(action)} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 break-words text-gray-800">{action.titre}</span>
                  <button
                    type="button"
                    onClick={() => setSelected(actionKey(action))}
                    className="shrink-0 font-medium text-brand-700 underline"
                  >
                    Ouvrir
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
        {plan?.budget !== undefined && (
          <details className={SECTION}>
            <summary className={SUMMARY}>Budget du mois</summary>
            {budget.data && <Budget budget={budget.data} />}
            {budget.data === null && (
              <p className="mt-2 text-gray-600">Aucune opération bancaire reçue : reconnecte ta banque pour suivre ce budget.</p>
            )}
            {budget.isError && <p className="mt-2 text-red-600">Impossible de calculer le budget.</p>}
          </details>
        )}
        {plan?.projection && (
          <details className={SECTION}>
            <summary className={SUMMARY}>Projection sur {plan.projection.annees} ans</summary>
            <ProjectionTable projection={plan.projection} />
          </details>
        )}
        {finished.length > 0 && (
          <details className={SECTION}>
            <summary className={SUMMARY}>Actions terminées ({finished.length})</summary>
            <FinishedActions actions={finished} />
          </details>
        )}
      </div>
    </section>
  )
}
