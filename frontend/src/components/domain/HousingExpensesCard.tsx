// frontend/src/components/domain/HousingExpensesCard.tsx
//
// Dépenses classées « Logement » : ce qui revient chaque mois, et le reste.
import { useState, type ReactNode } from 'react'
import { useAssignCategory, useCategories, useRecurring, useSpending } from '@/hooks/useTransactions'
import type { SpendingOperation } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { housingMonth, housingMonths } from '@/utils/housing'
import { periodLabel } from '@/utils/period'
import { TransactionRow } from './TransactionRow'

const shortDay = (date: string): string => formatDay(date, { day: 'numeric', month: 'short' })

// Premier jour du mois, onze mois plus tôt.
function yearStart(today: string): string {
  const [year, month] = today.split('-').map(Number)
  return new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 10)
}

function Row({ nom, detail, montant, paid }: { nom: string; detail: string; montant: string; paid?: boolean }) {
  return (
    <span className={`flex items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm ${paid ? 'bg-gray-100 text-gray-600' : 'text-gray-900'}`}>
      <span className="min-w-0 break-words">
        {nom} <span className="whitespace-nowrap text-xs text-gray-500">{detail}</span>
      </span>
      <span className="shrink-0 font-medium tabular-nums">{montant}</span>
    </span>
  )
}

function Column({ title, total, children }: { title: string; total: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="flex items-baseline justify-between gap-3 px-3 text-sm font-semibold text-gray-900">
        {title} <span className="tabular-nums">{total}</span>
      </h3>
      <ul className="mt-2 space-y-1">{children}</ul>
    </section>
  )
}

export function HousingExpensesCard() {
  const today = localIsoDate()
  const spending = useSpending(yearStart(today), today)
  const recurring = useRecurring()
  const categories = useCategories()
  const assign = useAssignCategory()
  const [chosen, setChosen] = useState<string | null>(null)

  const failed = spending.isError || recurring.isError || categories.isError
  const ready = spending.data && recurring.data && categories.data
  const months = housingMonths(spending.data ?? [], today)
  const month = chosen && months.includes(chosen) ? chosen : months[0]
  const index = months.indexOf(month)
  const { devise, fixes, aVenir, variables, totalFixes, totalAVenir, totalVariables } = housingMonth(
    spending.data ?? [],
    recurring.data?.depenses ?? [],
    month,
    today,
  )
  const money = (value: number): string => formatCurrency(value, devise)

  const operation = (tx: SpendingOperation, paid: boolean) => (
    <li key={tx.id}>
      <details>
        <summary className="cursor-pointer list-none rounded-md hover:ring-1 hover:ring-gray-300 [&::-webkit-details-marker]:hidden">
          <Row nom={tx.nom} detail={shortDay(tx.date)} montant={money(-tx.amount)} paid={paid} />
        </summary>
        <ul className="px-3">
          <TransactionRow
            transaction={tx}
            categories={categories.data ?? []}
            disabled={assign.isPending}
            recurring={tx.recurrente}
            onAssign={(assignment) => assign.mutate(assignment)}
          />
        </ul>
      </details>
    </li>
  )

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Dépenses de l'appartement</h2>
          {ready && (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-bold text-gray-900">{money(totalFixes + totalVariables)}</span>
              {totalAVenir > 0 && <span className="text-xs text-gray-600">et {money(totalAVenir)} encore à payer</span>}
            </p>
          )}
        </div>
        {ready && (
          <div className="flex items-center gap-1 text-sm">
            <button
              type="button"
              disabled={index === months.length - 1}
              onClick={() => setChosen(months[index + 1])}
              aria-label="Mois précédent"
              className="icon-btn disabled:opacity-30"
            >
              ‹
            </button>
            <span aria-live="polite" className="min-w-32 text-center font-medium capitalize text-gray-900">
              {periodLabel(month)}
            </span>
            <button type="button" disabled={index === 0} onClick={() => setChosen(months[index - 1])} aria-label="Mois suivant" className="icon-btn disabled:opacity-30">
              ›
            </button>
          </div>
        )}
      </div>
      {!ready && !failed && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {failed && <p className="mt-4 text-sm text-red-600">Impossible de charger les dépenses.</p>}
      {assign.isError && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {assign.error.message}
        </p>
      )}
      {ready && (
        <>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            <Column title="Charges fixes" total={money(totalFixes + totalAVenir)}>
              {aVenir.map(({ nom, montant, prochaine }, row) => (
                <li key={row}>
                  <Row nom={nom} detail={`prévu le ${shortDay(prochaine)}`} montant={money(montant)} />
                </li>
              ))}
              {fixes.map((tx) => operation(tx, true))}
              {fixes.length + aVenir.length === 0 && <li className="px-3 text-sm text-gray-600">Aucune ce mois-ci.</li>}
            </Column>
            <Column title="Charges variables" total={money(totalVariables)}>
              {variables.map((tx) => operation(tx, false))}
              {variables.length === 0 && <li className="px-3 text-sm text-gray-600">Aucune ce mois-ci.</li>}
            </Column>
          </div>
          <p className="mt-4 text-xs text-gray-500">
            Opérations classées « Logement » dans Finance. Fixes : celles qui reviennent chaque mois ; sur fond gris, déjà payées.
          </p>
        </>
      )}
    </section>
  )
}
