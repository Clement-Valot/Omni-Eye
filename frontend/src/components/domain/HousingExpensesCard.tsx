// frontend/src/components/domain/HousingExpensesCard.tsx
//
// Dépenses classées « Logement » : ce qui revient chaque mois, et le reste,
// complété par les achats d'Ameublement quand les relevés manquent.
import { useState, type ReactNode } from 'react'
import { PeriodPicker } from '@/components/ui/PeriodPicker'
import { useFurnishings } from '@/hooks/useFurnishings'
import { useAssignCategory, useCategories, useRecurring, useSpending } from '@/hooks/useTransactions'
import type { SpendingOperation } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { bankCoverage, housingMonths, housingPeriod, missingPurchases } from '@/utils/housing'
import { periodOf, periodsOf, type PeriodKind } from '@/utils/period'
import { TransactionRow } from './TransactionRow'

const KINDS: PeriodKind[] = ['mois', 'trimestre', 'annee', 'tout']
const HISTORY_START = '2000-01-01'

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
      <ul className="scrollbar-thin mt-2 max-h-96 space-y-1 overflow-y-auto">{children}</ul>
    </section>
  )
}

export function HousingExpensesCard() {
  const today = localIsoDate()
  const spending = useSpending(HISTORY_START, today)
  const furnishings = useFurnishings()
  const recurring = useRecurring()
  const categories = useCategories()
  const assign = useAssignCategory()
  const [kind, setKind] = useState<PeriodKind>('mois')
  const [chosen, setChosen] = useState<string | null>(null)

  const failed = spending.isError || recurring.isError || categories.isError || furnishings.isError
  const ready = spending.data && recurring.data && categories.data && furnishings.data
  const operations = spending.data ?? []
  const purchases = missingPurchases(furnishings.data ?? [], operations, today)
  const months = housingMonths(operations, purchases, today)
  const periods = periodsOf(months, kind)
  const period = chosen && periods.includes(chosen) ? chosen : periods[0]
  const { devise, fixes, aVenir, variables, achats, totalFixes, totalAVenir, totalVariables } = housingPeriod(
    operations,
    purchases,
    recurring.data?.depenses ?? [],
    { kind, period, today },
  )
  const isCovered = bankCoverage(operations, today)
  const isIncomplete = operations.length > 0 && months.some((month) => periodOf(month, kind) === period && !isCovered(`${month}-01`))
  const shortDay = (date: string): string => formatDay(date, { day: 'numeric', month: 'short', ...(kind === 'tout' && { year: 'numeric' }) })

  // Reste au même endroit du calendrier : le trimestre ou l'année du mois affiché.
  function changeKind(next: PeriodKind): void {
    const current = months.find((month) => periodOf(month, kind) === period) ?? months[0]
    setKind(next)
    setChosen(periodOf(current, next))
  }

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

  const variableRows = [
    ...variables.map((tx) => ({ date: tx.date.slice(0, 10), row: operation(tx, false) })),
    ...achats.map(({ id, nom, date, prix }) => ({
      date,
      row: (
        <li key={id}>
          <Row nom={nom} detail={`${shortDay(date)} · Ameublement`} montant={money(prix)} />
        </li>
      ),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Dépenses de l'appartement</h2>
          {ready && (
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-bold text-gray-900">{money(totalFixes + totalVariables)}</span>
              {totalAVenir > 0 && <span className="text-xs text-gray-600">et {money(totalAVenir)} encore à payer ce mois-ci</span>}
            </p>
          )}
        </div>
        {ready && (
          <PeriodPicker kinds={KINDS} kind={kind} onKindChange={changeKind} periods={periods} period={period} onPeriodChange={setChosen} />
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
              {fixes.length + aVenir.length === 0 && <li className="px-3 text-sm text-gray-600">Aucune sur cette période.</li>}
            </Column>
            <Column title="Charges variables" total={money(totalVariables)}>
              {variableRows.map(({ row }) => row)}
              {variableRows.length === 0 && <li className="px-3 text-sm text-gray-600">Aucune sur cette période.</li>}
            </Column>
          </div>
          <p className="mt-4 text-xs text-gray-500">
            Opérations classées « Logement » dans Finance. Fixes : celles qui reviennent chaque mois ; sur fond gris, déjà payées.
          </p>
          {isIncomplete && (
            <p className="mt-1 text-xs text-gray-700">
              Relevés bancaires incomplets sur cette période : les achats d'Ameublement complètent les charges variables, mais des charges fixes manquent.
            </p>
          )}
        </>
      )}
    </section>
  )
}
