// frontend/src/components/domain/TransactionList.tsx
//
// Liste des transactions bancaires (tirées automatiquement par la synchro
// Enable Banking, cf. bankConnections.service.ts). Volontairement PAS
// factorisée avec EntryList : les transactions sont en lecture seule (pas de
// suppression individuelle — une transaction supprimée réapparaîtrait à la
// prochaine synchro) et affichent un montant signé coloré, ce qui aurait
// demandé de complexifier EntryList pour un seul consommateur.
import type { Transaction } from '@/types'
import { formatDay } from '@/utils/date'

export interface TransactionListProps {
  title: string
  transactions: Transaction[] | undefined
  isLoading: boolean
  isError: boolean
  emptyLabel: string
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
      signDisplay: 'always',
    }).format(amount)
  } catch {
    return `${amount > 0 ? '+' : ''}${amount.toFixed(2)} ${currency}`
  }
}

export function TransactionList({ title, transactions, isLoading, isError, emptyLabel }: TransactionListProps) {
  return (
    <div className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">{title}</h2>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-red-600">Impossible de charger les transactions. Réessaie plus tard.</p>
      )}

      {!isLoading && !isError && (transactions?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-gray-400">
          <span className="text-4xl">💳</span>
          <p className="text-sm">{emptyLabel}</p>
        </div>
      )}

      {!isLoading && !isError && transactions && transactions.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {transactions.map((tx) => (
            <li key={tx.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-800">
                  {tx.description || tx.account}
                </p>
                <p className="truncate text-xs text-gray-500">
                  {formatDay(tx.date)} · {tx.account}
                </p>
              </div>

              <span
                className={`shrink-0 text-sm font-semibold ${
                  tx.amount < 0 ? 'text-gray-700' : 'text-emerald-600'
                }`}
              >
                {formatMoney(tx.amount, tx.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
