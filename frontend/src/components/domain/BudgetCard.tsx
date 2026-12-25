// frontend/src/components/domain/BudgetCard.tsx
import { useState } from 'react'
import { CategoryPie, type PieSlice } from '@/components/charts/CategoryPie'
import { incomeSlices } from '@/components/charts/series'
import { useBudget, useCategories } from '@/hooks/useTransactions'
import type { BudgetTracking } from '@/types'
import { formatWholeCurrency } from '@/utils/format'
import { PERIOD_LABELS, periodLabel, periodOf, periodsOf, type PeriodKind } from '@/utils/period'

// Le lien mène à une section repliée : l'ouvrir avant d'y défiler.
function openPayments(): void {
  document.querySelector<HTMLDetailsElement>('#paiements')?.setAttribute('open', '')
}

function Breakdown({ title, slices, total, devise, empty }: { title: string; slices: PieSlice[]; total: number; devise: string; empty: string }) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-medium text-gray-700">{title}</h3>
      <p className="mt-1 text-2xl font-bold text-gray-900">{formatWholeCurrency(total, devise)}</p>
      <div className="mt-4">
        {slices.length > 0 ? <CategoryPie slices={slices} currency={devise} /> : <p className="text-sm text-gray-600">{empty}</p>}
      </div>
    </div>
  )
}

function BudgetContent({ budget, categories }: { budget: BudgetTracking; categories: string[] }) {
  const { devise, revenus, nonClasse } = budget
  // Une catégorie plus remboursée que dépensée compte dans le total, sans part.
  const spending: PieSlice[] = budget.categories
    .filter(({ depense }) => depense > 0)
    .map(({ nom, depense, plafond }) => ({
      name: nom,
      value: depense,
      slot: Math.max(0, categories.indexOf(nom)),
      note: plafond === undefined ? undefined : `(plafond : ${formatWholeCurrency(plafond, devise)})`,
    }))
  if (nonClasse > 0) spending.push({ name: 'À classer', value: nonClasse, slot: null })
  const exceeded = budget.categories.filter(({ depense, plafond }) => plafond !== undefined && depense > plafond)

  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Breakdown
          title="Dépenses"
          slices={spending}
          total={budget.categories.reduce((sum, { depense }) => sum + depense, nonClasse)}
          devise={devise}
          empty="Aucune dépense sur cette période."
        />
        <Breakdown
          title="Revenus"
          slices={incomeSlices(revenus)}
          total={revenus.reduce((sum, { montant }) => sum + montant, 0)}
          devise={devise}
          empty="Aucun revenu sur cette période."
        />
      </div>
      {exceeded.length > 0 && (
        <p className="mt-4 text-sm text-red-600">
          Plafond dépassé :{' '}
          {exceeded
            .map(({ nom, depense, plafond }) => `${nom} (${formatWholeCurrency(depense, devise)} sur ${formatWholeCurrency(plafond!, devise)})`)
            .join(', ')}
        </p>
      )}
      {nonClasse > 0 && (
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

const KINDS = Object.keys(PERIOD_LABELS) as PeriodKind[]

export function BudgetCard() {
  const [kind, setKind] = useState<PeriodKind>('mois')
  const [period, setPeriod] = useState<string>()
  const budget = useBudget(period)
  const categories = useCategories()
  const months = budget.data?.moisDisponibles ?? []

  // Reste au même endroit du calendrier : le trimestre ou l'année du mois affiché.
  function changeKind(next: PeriodKind): void {
    const current = budget.data && months.find((month) => periodOf(month, kind) === budget.data!.periode)
    setKind(next)
    setPeriod(periodOf(current ?? months[0], next))
  }

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-gray-500">Dépenses et Revenus</h2>
        {budget.data && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Durée affichée" className="inline-flex rounded-lg bg-gray-100 p-1">
              {KINDS.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={kind === value}
                  onClick={() => changeKind(value)}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    kind === value ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {PERIOD_LABELS[value]}
                </button>
              ))}
            </div>
            <select
              aria-label="Période affichée"
              value={period ?? budget.data.periode}
              onChange={(e) => setPeriod(e.target.value)}
              className="form-field py-1.5"
            >
              {periodsOf(months, kind).map((value) => (
                <option key={value} value={value}>
                  {periodLabel(value)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {(budget.isLoading || categories.isLoading) && <div className="mt-4 h-96 animate-pulse rounded-lg bg-gray-100" />}
      {(budget.isError || categories.isError) && (
        <p className="mt-4 text-sm text-red-600">Impossible de calculer les dépenses et les revenus.</p>
      )}
      {budget.data === null && (
        <p className="mt-4 text-sm text-gray-600">Aucune opération bancaire reçue. Connecte une banque pour les voir ici.</p>
      )}
      {budget.data && categories.data && (
        <div className={`transition-opacity ${budget.isPlaceholderData ? 'opacity-50' : ''}`}>
          <BudgetContent key={budget.data.periode} budget={budget.data} categories={categories.data} />
        </div>
      )}
    </section>
  )
}
