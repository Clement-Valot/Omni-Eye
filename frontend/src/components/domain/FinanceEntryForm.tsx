// frontend/src/components/domain/FinanceEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateEntry } from '@/hooks/useEntries'

export type AccountType =
  | 'bank'
  | 'savings'
  | 'brokerage'
  | 'pea'
  | 'insurance_life'
  | 'per'
  | 'scpi'
  | 'other'

export interface FinanceMetrics {
  [key: string]: unknown
  account: string
  accountType: AccountType
  balance: number
  currency: string
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: 'Compte bancaire',
  savings: 'Épargne / livret',
  brokerage: 'Compte-titres (CTO)',
  pea: 'PEA',
  insurance_life: 'Assurance vie',
  per: 'PER',
  scpi: 'SCPI / immobilier papier',
  other: 'Autre',
}

// Suggestions de comptes courants pour limiter les variantes orthographiques
// (ex: "Revolut" vs "revolut") qui casseraient l'agrégation par nom de compte
// côté FinancePage. Reste un champ texte libre — pas de table Account dédiée
// pour ce sprint (over-engineering pour un MVP à saisie manuelle, cf. décision
// avec Clément : agrégation réelle multi-banques repoussée).
const ACCOUNT_SUGGESTIONS = [
  'Revolut',
  'Société Générale',
  'BUX',
  'PEA Bourse Direct',
  'Linxea (Générali)',
  'Placement Direct PER',
  'Iroko Zen',
]

const CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF']

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function FinanceEntryForm() {
  const createEntry = useCreateEntry()

  const [date, setDate] = useState(todayIsoDate())
  const [account, setAccount] = useState('')
  const [accountType, setAccountType] = useState<AccountType>('bank')
  const [balance, setBalance] = useState('')
  const [currency, setCurrency] = useState('EUR')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!account.trim()) {
      setError('Indique le nom du compte')
      return
    }

    if (balance.trim() === '') {
      setError('Indique le solde')
      return
    }
    const parsedBalance = Number(balance)
    if (!Number.isFinite(parsedBalance)) {
      setError('Le solde doit être un nombre')
      return
    }

    const metrics: FinanceMetrics = {
      account: account.trim(),
      accountType,
      balance: parsedBalance,
      currency,
    }

    try {
      await createEntry.mutateAsync({
        domain: 'FINANCE',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setBalance('')
      setNotes('')
      // account/accountType/currency conservés : on re-saisit souvent le même
      // compte à la suite (relevé multi-comptes le même jour).
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
        Nouveau solde
      </h2>

      <div>
        <label htmlFor="finance-date" className="block text-sm font-medium text-gray-700">
          Date
        </label>
        <input
          id="finance-date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      <div>
        <label htmlFor="finance-account" className="block text-sm font-medium text-gray-700">
          Compte
        </label>
        <input
          id="finance-account"
          type="text"
          required
          list="finance-account-suggestions"
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          placeholder="Revolut, Société Générale, BUX…"
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <datalist id="finance-account-suggestions">
          {ACCOUNT_SUGGESTIONS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>

      <div>
        <label htmlFor="finance-account-type" className="block text-sm font-medium text-gray-700">
          Type de compte
        </label>
        <select
          id="finance-account-type"
          value={accountType}
          onChange={(e) => setAccountType(e.target.value as AccountType)}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          {(Object.entries(ACCOUNT_TYPE_LABELS) as [AccountType, string][]).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-4">
        <div>
          <label htmlFor="finance-balance" className="block text-sm font-medium text-gray-700">
            Solde
          </label>
          <input
            id="finance-balance"
            type="number"
            step="0.01"
            required
            value={balance}
            onChange={(e) => setBalance(e.target.value)}
            placeholder="1250.50"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div>
          <label htmlFor="finance-currency" className="block text-sm font-medium text-gray-700">
            Devise
          </label>
          <select
            id="finance-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="mt-1 block rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="finance-notes" className="block text-sm font-medium text-gray-700">
          Notes (optionnel)
        </label>
        <textarea
          id="finance-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <button
        type="submit"
        disabled={createEntry.isPending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-60"
      >
        {createEntry.isPending ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>
  )
}
