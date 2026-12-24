// frontend/src/pages/FinancePage.tsx
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  ACCOUNT_TYPE_LABELS,
  FinanceEntryForm,
  type AccountType,
  type FinanceMetrics,
} from '@/components/domain/FinanceEntryForm'
import { EntryList } from '@/components/domain/EntryList'
import { GauthiericheCard } from '@/components/domain/GauthiericheCard'
import { BankConnections } from '@/components/domain/BankConnections'
import { TransactionList } from '@/components/domain/TransactionList'
import { useDeleteEntry, useEntries } from '@/hooks/useEntries'
import { useTransactions } from '@/hooks/useTransactions'
import { useEffect, useState } from 'react'
import type { Entry } from '@/types'
import { formatDay } from '@/utils/date'
import { BalanceTrends } from '@/components/charts/BalanceTrends'

const ACCOUNT_TYPE_BADGE: Record<AccountType, string> = {
  bank: 'bg-blue-100 text-blue-700',
  savings: 'bg-emerald-100 text-emerald-700',
  brokerage: 'bg-purple-100 text-purple-700',
  pea: 'bg-amber-100 text-amber-700',
  insurance_life: 'bg-rose-100 text-rose-700',
  per: 'bg-indigo-100 text-indigo-700',
  scpi: 'bg-orange-100 text-orange-700',
  other: 'bg-gray-100 text-gray-600',
}

function asFinanceMetrics(metrics: Entry['metrics']): FinanceMetrics | null {
  if (
    typeof metrics.account === 'string' &&
    typeof metrics.balance === 'number' &&
    typeof metrics.accountType === 'string' &&
    typeof metrics.currency === 'string'
  ) {
    return metrics as unknown as FinanceMetrics
  }
  return null
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

// Patrimoine agrégé à partir des snapshots manuels : pour chaque compte, on
// retient le solde le plus récent (les entries sont déjà triées par date
// décroissante côté API) et on somme par devise. Pas de conversion de change
// — dette assumée pour ce sprint (voir décision : agrégation réelle
// multi-banques repoussée à plus tard).
function computeNetWorthByCurrency(entries: Entry[]): Map<string, number> {
  const latestByAccount = new Map<string, FinanceMetrics>()

  for (const entry of entries) {
    const metrics = asFinanceMetrics(entry.metrics)
    if (!metrics) continue
    if (!latestByAccount.has(metrics.account)) {
      latestByAccount.set(metrics.account, metrics)
    }
  }

  const totals = new Map<string, number>()
  for (const metrics of latestByAccount.values()) {
    totals.set(metrics.currency, (totals.get(metrics.currency) ?? 0) + metrics.balance)
  }
  return totals
}

// Lit ?bank_connection=success|error déposé par le callback PSD2 backend
// (redirection pleine page, cf. BankConnections.tsx) et nettoie l'URL une
// fois lu pour ne pas ré-afficher le bandeau à un refresh.
function useBankConnectionCallbackBanner(): 'success' | 'error' | null {
  const [status, setStatus] = useState<'success' | 'error' | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const value = params.get('bank_connection')
    if (value === 'success' || value === 'error') {
      setStatus(value)
      params.delete('bank_connection')
      const query = params.toString()
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
    }
  }, [])

  return status
}

export function FinancePage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Entry | null>(null)
  // limit large : nécessaire pour retrouver le dernier solde de chaque compte,
  // pas seulement les entrées les plus récentes tous comptes confondus.
  const { data, isLoading, isError } = useEntries({ domain: 'FINANCE', limit: 500 })
  const deleteEntry = useDeleteEntry()
  const bankConnectionBanner = useBankConnectionCallbackBanner()
  // limit 50 : "derniers paiements", pas un historique complet — la vue
  // d'ensemble (graphiques, courbe de dépenses) viendra dans un second temps
  // avec sa propre requête agrégée, pas via cette liste.
  const {
    data: transactionsData,
    isLoading: isLoadingTransactions,
    isError: isErrorTransactions,
  } = useTransactions({ limit: 50 })

  const entries = data?.data ?? []
  const netWorthByCurrency = computeNetWorthByCurrency(entries)
  const trackedAccounts = new Set(
    entries.map((e) => asFinanceMetrics(e.metrics)?.account).filter((a): a is string => !!a)
  ).size

  return (
    <div className="space-y-6">
      <PageHeader
        accent="FINANCE"
        title="💰 Finance"
        subtitle="Suivi des soldes par compte (banque, épargne, titres…)"
        actionLabel="Nouvelle entrée"
        onAction={() => setFormOpen(true)}
      />

      {bankConnectionBanner === 'success' && (
        <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Compte bancaire connecté. Utilise "Synchroniser" pour récupérer le solde.
        </div>
      )}
      {bankConnectionBanner === 'error' && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          La connexion bancaire a échoué. Réessaie, ou vérifie la configuration Enable Banking.
        </div>
      )}

      <GauthiericheCard />

      <BankConnections />

      {!isLoading && !isError && trackedAccounts > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[...netWorthByCurrency.entries()].map(([currency, total]) => (
            <div key={currency} className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
              <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                Total {currency}
              </p>
              <p className="mt-2 text-2xl font-bold text-gray-900">{formatMoney(total, currency)}</p>
            </div>
          ))}
          <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
              Comptes suivis
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-900">{trackedAccounts}</p>
          </div>
        </div>
      )}

      <BalanceTrends />

      <EntryList
        title="Soldes enregistrés"
        entries={data?.data}
        isLoading={isLoading}
        isError={isError}
        onDelete={(id) => deleteEntry.mutate(id)}
        isDeleting={deleteEntry.isPending}
        deleteFailed={deleteEntry.isError}
        onEdit={setEditing}
        // Soldes synchronisés : la banque fait foi, pas de modification manuelle.
        canEdit={(entry) => entry.metrics.source !== 'enable_banking'}
        emptyLabel="Aucun solde enregistré"
        renderPrimary={(entry) => {
          const metrics = asFinanceMetrics(entry.metrics)
          if (!metrics) return '—'
          return `${metrics.account} · ${formatMoney(metrics.balance, metrics.currency)}`
        }}
        renderSecondary={(entry) => formatDay(entry.date)}
        renderBadge={(entry) => {
          const metrics = asFinanceMetrics(entry.metrics)
          if (!metrics) return null
          return (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                ACCOUNT_TYPE_BADGE[metrics.accountType] ?? 'bg-gray-100 text-gray-600'
              }`}
            >
              {ACCOUNT_TYPE_LABELS[metrics.accountType] ?? metrics.accountType}
            </span>
          )
        }}
      />

      <TransactionList
        title="Derniers paiements"
        transactions={transactionsData?.data}
        isLoading={isLoadingTransactions}
        isError={isErrorTransactions}
        emptyLabel="Aucune transaction — synchronise un compte bancaire pour les récupérer"
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouveau solde">
        <FinanceEntryForm onSuccess={() => setFormOpen(false)} />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier le solde">
        {editing && (
          <FinanceEntryForm key={editing.id} entry={editing} onSuccess={() => setEditing(null)} />
        )}
      </Modal>
    </div>
  )
}
