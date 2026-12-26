// frontend/src/components/domain/InvestmentsCard.tsx
//
// Encadré « Investissements » : SCPI, PER et assurance vie, suivis par relevés
// saisis chaque mois, faute de connexion possible.
import { useState } from 'react'
import { InvestmentChart } from '@/components/charts/InvestmentChart'
import { formatRate } from '@/components/charts/YearMarkLabel'
import { Modal } from '@/components/ui/Modal'
import { useInvestments, useRemoveStatement } from '@/hooks/useInvestments'
import type { Investment, InvestmentStatement } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { dueInvestments } from '@/utils/investments'
import { gainOf } from '@/utils/portfolio'
import { GainText } from './GainText'
import { StatementForm } from './StatementForm'

const longDay = (date: string): string => formatDay(date, { day: 'numeric', month: 'long', year: 'numeric' })
const euros = (value: number): string => formatCurrency(value, 'EUR')

function Statements({ investment, onEdit }: { investment: Investment; onEdit: (statement: InvestmentStatement) => void }) {
  const { id, nom, releves } = investment
  const remove = useRemoveStatement()
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer font-medium text-gray-700">Relevés ({releves.length})</summary>
      <ul className="scrollbar-thin mt-1 max-h-64 divide-y divide-gray-100 overflow-y-auto pr-2">
        {[...releves].reverse().map((statement) => {
          const { date, valeur, verse, revenus } = statement
          return (
            <li key={date} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="min-w-0 flex-1 basis-40 text-gray-600">
                {longDay(date)}
                <span className="block text-xs text-gray-500">
                  {verse === null ? 'Total versé inconnu' : `${euros(verse)} versés`}
                  {revenus > 0 && `, ${euros(revenus)} de dividendes`}
                </span>
              </span>
              <span className="font-semibold tabular-nums text-gray-900">{euros(valeur)}</span>
              <span className="flex gap-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onEdit(statement)}
                  aria-label={`Modifier le relevé ${nom} du ${longDay(date)}`}
                  className="min-h-8 text-brand-700 underline"
                >
                  Modifier
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => window.confirm(`Supprimer le relevé ${nom} du ${longDay(date)} ?`) && remove.mutate({ id, date })}
                  aria-label={`Supprimer le relevé ${nom} du ${longDay(date)}`}
                  className="min-h-8 text-red-600 underline disabled:opacity-60"
                >
                  Supprimer
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      {remove.isError && (
        <p role="alert" className="text-xs text-red-600">
          Suppression impossible. Réessaie.
        </p>
      )}
    </details>
  )
}

function InvestmentSection({ investment, onEdit }: { investment: Investment; onEdit: (statement: InvestmentStatement) => void }) {
  const { nom, support, releves, rendement } = investment
  const last = releves[releves.length - 1]
  const dividends = releves.reduce((sum, { revenus }) => sum + revenus, 0)
  return (
    <section aria-label={nom} className="border-t border-gray-200 pt-4">
      <h3 className="text-sm font-semibold text-gray-900">
        {nom} <span className="font-normal text-gray-500">{support}</span>
      </h3>
      {!last ? (
        <p className="mt-1 text-sm text-gray-600">Aucun relevé pour l'instant.</p>
      ) : (
        <>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <span className="text-xl font-bold text-gray-900">{euros(last.valeur)}</span>
            {last.verse !== null && (
              <span className="text-sm font-semibold">
                <GainText gain={gainOf(last.verse, last.valeur)} />
              </span>
            )}
            <span className="text-xs text-gray-500">
              {last.verse !== null && `pour ${euros(last.verse)} versés, `}au {longDay(last.date)}
              {dividends > 0 && `, hors ${euros(dividends)} de dividendes reçus`}
            </span>
          </p>
          {releves.length > 1 ? (
            <div
              role="img"
              aria-label={`${nom} : de ${euros(releves[0].valeur)} à ${euros(last.valeur)}. Taux de rendement interne : ${rendement.annees
                .map(({ annee, taux }) => `${annee}, ${formatRate(taux)}`)
                .join(' ; ')}`}
            >
              <InvestmentChart releves={releves} annees={rendement.annees} />
            </div>
          ) : (
            <p className="mt-1 text-sm text-gray-600">La courbe apparaîtra au deuxième relevé.</p>
          )}
          {rendement.moyen !== null && (
            <p className="mt-2 text-sm font-semibold text-gray-900">{formatRate(rendement.moyen)} par an depuis le premier relevé</p>
          )}
          {last.verse === null && releves.length > 1 && (
            <p className="mt-2 text-xs text-gray-500">Total versé non saisi : un versement est compté comme un gain.</p>
          )}
          <Statements investment={investment} onEdit={onEdit} />
        </>
      )}
    </section>
  )
}

// Rappel en haut de la page Finance, un mois après le dernier relevé.
export function InvestmentReminder({ onOpen }: { onOpen: () => void }) {
  const { data } = useInvestments()
  const due = dueInvestments(data ?? [], localIsoDate())
  if (due.length === 0) return null
  return (
    <div
      role="status"
      data-accent="FINANCE"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-accent/25 px-4 py-3 text-sm text-gray-900"
    >
      <p>
        <span className="font-semibold">Relevé du mois à saisir :</span> {due.map(({ nom }) => nom).join(', ')}
      </p>
      <button type="button" onClick={onOpen} className="btn-primary px-3 py-1.5">
        Saisir
      </button>
    </div>
  )
}

interface InvestmentsCardProps {
  isAdding: boolean
  onAdd: () => void
  onClose: () => void
}

export function InvestmentsCard({ isAdding, onAdd, onClose }: InvestmentsCardProps) {
  const { data, isLoading, isError } = useInvestments()
  const [edited, setEdited] = useState<{ investment: Investment; statement: InvestmentStatement } | null>(null)
  const latest = data?.flatMap(({ releves }) => releves[releves.length - 1] ?? []) ?? []

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Investissements</h2>
          {latest.length > 0 && <p className="mt-1 text-2xl font-bold text-gray-900">{euros(latest.reduce((sum, { valeur }) => sum + valeur, 0))}</p>}
        </div>
        {data && (
          <button
            type="button"
            onClick={onAdd}
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            Nouveau relevé
          </button>
        )}
      </div>
      {isLoading && <div className="mt-4 h-64 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger tes investissements.</p>}
      {data && (
        <div className="mt-4 space-y-6">
          {latest.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="wealth-key h-0.5 w-3 rounded-full" /> Valeur
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="w-4 border-t-2 border-dashed border-gray-500" /> Total versé
              </span>
              <span>Traits verticaux : taux de rendement interne de l'année, entre deux relevés</span>
            </div>
          )}
          {data.map((investment) => (
            <InvestmentSection key={investment.id} investment={investment} onEdit={(statement) => setEdited({ investment, statement })} />
          ))}
        </div>
      )}
      {data && (
        <Modal open={isAdding} onClose={onClose} title="Nouveau relevé">
          <StatementForm investments={data} onSaved={onClose} />
        </Modal>
      )}
      <Modal open={edited !== null} onClose={() => setEdited(null)} title={`Modifier le relevé${edited ? ` ${edited.investment.nom}` : ''}`}>
        {edited && <StatementForm investments={[edited.investment]} edited={edited.statement} onSaved={() => setEdited(null)} />}
      </Modal>
    </section>
  )
}
