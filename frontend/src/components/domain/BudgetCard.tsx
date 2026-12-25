// frontend/src/components/domain/BudgetCard.tsx
import { useState } from 'react'
import { CategoryPie, SliceKey } from '@/components/charts/CategoryPie'
import { incomeSlices, type Slice } from '@/components/charts/series'
import { useBudget, useCategories } from '@/hooks/useTransactions'
import type { BudgetTracking } from '@/types'
import { formatDay } from '@/utils/date'
import { formatWholeCurrency } from '@/utils/format'

const monthLabel = (mois: string): string => formatDay(`${mois}-01`, { month: 'long', year: 'numeric' })

// Le lien mène à une section repliée : l'ouvrir avant d'y défiler.
function openPayments(): void {
  document.querySelector<HTMLDetailsElement>('#paiements')?.setAttribute('open', '')
}

interface Row extends Slice {
  plafond?: number
}

function Breakdown({ title, rows, devise, empty }: { title: string; rows: Row[]; devise: string; empty: string }) {
  // Une catégorie plus remboursée que dépensée reste dans la légende, sans part.
  const slices = rows.filter(({ value }) => value > 0)
  const total = rows.reduce((sum, { value }) => sum + value, 0)
  const drawn = slices.reduce((sum, { value }) => sum + value, 0)

  return (
    <div className="min-w-0">
      <h3 className="text-sm font-medium text-gray-700">{title}</h3>
      <p className="mt-1 text-2xl font-bold text-gray-900">{formatWholeCurrency(total, devise)}</p>
      {rows.length === 0 && <p className="mt-4 text-sm text-gray-600">{empty}</p>}
      {rows.length > 0 && (
        <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <CategoryPie slices={slices} currency={devise} />
          <ul className="w-full min-w-0 flex-1 divide-y divide-gray-100 text-sm">
            {rows.map(({ name, value, slot, plafond }) => (
              <li key={name} className="flex items-center gap-2 py-1.5">
                <SliceKey slot={slot} />
                <span className="min-w-0 flex-1 break-words text-gray-800">{name}</span>
                <span className="text-right tabular-nums text-gray-900">
                  {formatWholeCurrency(value, devise)}
                  {plafond !== undefined && (
                    <span className={`block text-xs ${value > plafond ? 'font-medium text-red-600' : 'text-gray-500'}`}>
                      {value > plafond ? 'dépasse' : 'sur'} {formatWholeCurrency(plafond, devise)}
                    </span>
                  )}
                </span>
                <span className="w-10 shrink-0 text-right tabular-nums text-gray-500">
                  {value > 0 && `${Math.round((value / drawn) * 100)} %`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function BudgetContent({ budget, categories }: { budget: BudgetTracking; categories: string[] }) {
  const { devise, revenus } = budget
  const spending: Row[] = budget.categories.map(({ nom, depense, plafond }) => ({
    name: nom,
    value: depense,
    slot: Math.max(0, categories.indexOf(nom)),
    plafond,
  }))
  if (budget.nonClasse > 0) spending.push({ name: 'À classer', value: budget.nonClasse, slot: null })

  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Breakdown title="Dépenses" rows={spending} devise={devise} empty="Aucune dépense ce mois-ci." />
        <Breakdown title="Revenus" rows={incomeSlices(revenus)} devise={devise} empty="Aucun revenu ce mois-ci." />
      </div>
      {budget.nonClasse > 0 && (
        <p className="mt-4 text-sm text-gray-600">
          Classe tes dépenses dans{' '}
          <a href="#paiements" onClick={openPayments} className="font-medium text-brand-700 underline">
            Derniers paiements
          </a>{' '}
          : la catégorie est retenue pour les suivantes.
        </p>
      )}
    </>
  )
}

export function BudgetCard() {
  const [month, setMonth] = useState<string>()
  const budget = useBudget(month)
  const categories = useCategories()

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-gray-500">Budget du mois</h2>
        {budget.data && (
          <select
            aria-label="Mois affiché"
            value={budget.data.mois}
            onChange={(e) => setMonth(e.target.value)}
            className="form-field py-1.5"
          >
            {budget.data.moisDisponibles.map((mois) => (
              <option key={mois} value={mois}>
                {monthLabel(mois)}
              </option>
            ))}
          </select>
        )}
      </div>
      {(budget.isLoading || categories.isLoading) && <div className="mt-4 h-56 animate-pulse rounded-lg bg-gray-100" />}
      {(budget.isError || categories.isError) && <p className="mt-4 text-sm text-red-600">Impossible de calculer le budget.</p>}
      {budget.data === null && (
        <p className="mt-4 text-sm text-gray-600">Aucune opération bancaire reçue. Connecte une banque pour suivre ton budget.</p>
      )}
      {budget.data && categories.data && <BudgetContent budget={budget.data} categories={categories.data} />}
    </section>
  )
}
