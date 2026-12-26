// frontend/src/components/domain/TransactionRow.tsx
//
// Une opération bancaire : libellé, catégorie, montant et commentaire.
import { useState, type FormEvent } from 'react'
import { useSaveNote } from '@/hooks/useTransactions'
import type { Transaction } from '@/types'
import { formatDay } from '@/utils/date'
import { CategorySelect } from './CategorySelect'

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency, signDisplay: 'always' }).format(amount)
  } catch {
    return `${amount > 0 ? '+' : ''}${amount.toFixed(2)} ${currency}`
  }
}

function Note({ id, note, label }: { id: string; note: string | null; label: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const save = useSaveNote()

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft(note ?? '')}
        aria-label={`${note ? 'Modifier le commentaire' : 'Commenter'} : ${label}`}
        className={`mt-1 min-h-8 max-w-full whitespace-pre-line break-words text-left text-xs ${
          note ? 'text-gray-700' : 'font-medium text-brand-700 underline'
        }`}
      >
        {note ? `💬 ${note}` : 'Commenter'}
      </button>
    )
  }

  const submit = (event: FormEvent): void => {
    event.preventDefault()
    save.mutate({ id, note: draft.trim() || null }, { onSuccess: () => setDraft(null) })
  }
  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2">
      <input
        autoFocus
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => event.key === 'Escape' && setDraft(null)}
        maxLength={500}
        aria-label={`Commentaire : ${label}`}
        placeholder="Cadeau pour…, remboursé par…"
        className="form-field min-w-0 flex-1 basis-48 py-1.5"
      />
      <button type="submit" disabled={save.isPending} className="btn-primary px-3 py-2">
        {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
      </button>
      <button type="button" onClick={() => setDraft(null)} className="px-2 py-2 text-sm text-gray-600 hover:text-gray-900">
        Annuler
      </button>
      {save.isError && (
        <p role="alert" className="basis-full text-xs text-red-600">
          {save.error.message}
        </p>
      )}
    </form>
  )
}

interface TransactionRowProps {
  transaction: Transaction
  categories: string[]
  disabled: boolean
  recurring?: boolean // revient chaque mois
  onAssign: (assignment: { id: string; category: string | null }) => void
}

export function TransactionRow({ transaction: tx, categories, disabled, recurring, onAssign }: TransactionRowProps) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-36">
          <p className="line-clamp-2 break-words text-sm font-medium text-gray-800" title={tx.description ?? undefined}>
            {tx.description || 'Sans libellé'}
          </p>
          <p className="truncate text-xs text-gray-500">
            {formatDay(tx.date)} · {tx.account}
            {recurring && ' · récurrente'}
          </p>
        </div>
        <CategorySelect
          value={tx.category}
          emptyLabel={tx.amount < 0 ? 'À classer' : 'Rentrée'}
          categories={categories}
          label={`Catégorie de ${tx.description || 'cette opération'}`}
          disabled={disabled}
          onChange={(category) => onAssign({ id: tx.id, category })}
        />
        <span
          className={`ml-auto w-24 shrink-0 text-right text-sm font-semibold tabular-nums ${
            tx.amount < 0 ? 'text-gray-700' : 'text-emerald-600'
          }`}
        >
          {formatMoney(tx.amount, tx.currency)}
        </span>
      </div>
      <Note id={tx.id} note={tx.note} label={tx.description || 'opération sans libellé'} />
    </li>
  )
}
