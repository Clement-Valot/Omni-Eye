// frontend/src/components/domain/TransactionList.tsx
//
// Derniers paiements, repliés. Lecture seule sauf le commentaire et la
// catégorie : elle vaut pour toutes les opérations du même libellé, passées et à venir (categories.service.ts).
import { useState } from 'react'
import { useAssignCategory, useCategories, useTransactions } from '@/hooks/useTransactions'
import type { Transaction } from '@/types'
import { TransactionRow } from './TransactionRow'

const PAGE = 30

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
              <TransactionRow
                key={tx.id}
                transaction={tx}
                categories={categories.data ?? []}
                disabled={assign.isPending || !categories.data}
                onAssign={assign.mutate}
              />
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
