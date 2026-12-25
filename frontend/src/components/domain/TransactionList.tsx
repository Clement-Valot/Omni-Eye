// frontend/src/components/domain/TransactionList.tsx
//
// Derniers paiements, repliés. Lecture seule sauf la catégorie : elle vaut pour
// toutes les opérations du même libellé, passées et à venir (categories.service.ts).
import { useState } from 'react'
import { useAssignCategory, useCategories, useTransactions } from '@/hooks/useTransactions'
import type { Transaction } from '@/types'
import { formatDay } from '@/utils/date'
import { CategorySelect } from './CategorySelect'

const PAGE = 30

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, signDisplay: 'always' }).format(amount)
  } catch {
    return `${amount > 0 ? '+' : ''}${amount.toFixed(2)} ${currency}`
  }
}

const toClassify = ({ amount, category }: Transaction): boolean => amount < 0 && category === null

export function TransactionList() {
  const { data, isLoading, isError } = useTransactions({ limit: 500 })
  const categories = useCategories()
  const assign = useAssignCategory()
  const [onlyPending, setOnlyPending] = useState(false)
  const [shown, setShown] = useState(PAGE)

  const all = data?.data ?? []
  const pending = all.filter(toClassify)
  const visible = onlyPending ? pending : all

  return (
    <details id="paiements" className="scroll-mt-20 rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <summary className="cursor-pointer text-sm font-medium text-gray-700">
        Derniers paiements
        {pending.length > 0 && <span className="font-normal text-gray-500"> · {pending.length} à classer</span>}
      </summary>

      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-4 text-sm text-red-600">Impossible de charger les paiements. Réessaie plus tard.</p>}
      {data && all.length === 0 && (
        <p className="mt-4 text-sm text-gray-600">Aucun paiement. Synchronise un compte bancaire pour les récupérer.</p>
      )}

      {all.length > 0 && (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={onlyPending}
                onChange={(e) => {
                  setOnlyPending(e.target.checked)
                  setShown(PAGE)
                }}
                className="h-5 w-5 accent-brand-600"
              />
              À classer seulement
            </label>
            <p role="status" className={assign.isError ? 'text-red-600' : 'text-gray-500'}>
              {assign.isError && assign.error.message}
              {assign.data &&
                (assign.data.category
                  ? `${assign.data.updated} opération${assign.data.updated > 1 ? 's' : ''} dans « ${assign.data.category} »`
                  : 'Catégorie retirée')}
            </p>
          </div>
          {visible.length === 0 && <p className="mt-2 text-sm text-gray-600">Tout est classé.</p>}
          <ul className="divide-y divide-gray-100">
            {visible.slice(0, shown).map((tx) => (
              <li key={tx.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="line-clamp-2 break-words text-sm font-medium text-gray-800" title={tx.description ?? undefined}>
                    {tx.description || 'Sans libellé'}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {formatDay(tx.date)} · {tx.account}
                  </p>
                </div>
                <CategorySelect
                  value={tx.category}
                  emptyLabel={tx.amount < 0 ? 'À classer' : 'Rentrée'}
                  categories={categories.data ?? []}
                  label={`Catégorie de ${tx.description || 'cette opération'}`}
                  disabled={assign.isPending || !categories.data}
                  onChange={(category) => assign.mutate({ id: tx.id, category })}
                />
                <span
                  className={`w-24 shrink-0 text-right text-sm font-semibold tabular-nums ${
                    tx.amount < 0 ? 'text-gray-700' : 'text-emerald-600'
                  }`}
                >
                  {formatMoney(tx.amount, tx.currency)}
                </span>
              </li>
            ))}
          </ul>
          {visible.length > shown && (
            <button
              type="button"
              onClick={() => setShown((count) => count + PAGE)}
              className="mt-2 text-sm font-medium text-brand-700 underline"
            >
              Afficher plus
            </button>
          )}
        </>
      )}
    </details>
  )
}
