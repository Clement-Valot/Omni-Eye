// frontend/src/pages/FinancePage.tsx
import { useEffect, useState } from 'react'
import { WealthTrends } from '@/components/charts/WealthTrends'
import { BankConnections } from '@/components/domain/BankConnections'
import { BudgetCard } from '@/components/domain/BudgetCard'
import { GauthiericheCard } from '@/components/domain/GauthiericheCard'
import { ProjectionCard } from '@/components/domain/ProjectionCard'
import { TransactionList } from '@/components/domain/TransactionList'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { useBankConnections } from '@/hooks/useBankConnections'
import { useEntries } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { formatCurrency } from '@/utils/format'

// Dernier solde connu de chaque compte (entrées triées par date décroissante
// côté API), sommé par devise. Pas de conversion de change.
function currentBalances(entries: Entry[]): { accounts: number; totals: Map<string, number> } {
  const accounts = new Set<string>()
  const totals = new Map<string, number>()
  for (const { metrics } of entries) {
    const { account, balance, currency } = metrics
    if (typeof account !== 'string' || typeof balance !== 'number' || typeof currency !== 'string') continue
    if (accounts.has(account)) continue
    accounts.add(account)
    totals.set(currency, (totals.get(currency) ?? 0) + balance)
  }
  return { accounts: accounts.size, totals }
}

// Lit ?bank_connection=success|error déposé par le callback PSD2 du backend et
// nettoie l'URL pour ne pas le relire au prochain chargement.
function useBankCallback(): 'success' | 'error' | null {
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

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

export function FinancePage() {
  const [banksOpen, setBanksOpen] = useState(false)
  const callback = useBankCallback()
  const connections = useBankConnections()
  // limit large : il faut le dernier solde de chaque compte, pas seulement les
  // entrées les plus récentes tous comptes confondus.
  const { data } = useEntries({ domain: 'FINANCE', limit: 500 })
  const { accounts, totals } = currentBalances(data?.data ?? [])
  const broken = connections.data?.filter(({ status }) => status === 'ERROR' || status === 'EXPIRED') ?? []

  // Retour de la banque : la fenêtre s'ouvre sur le bouton Synchroniser.
  useEffect(() => {
    if (callback === 'success') setBanksOpen(true)
  }, [callback])

  return (
    <div className="space-y-6">
      <PageHeader
        accent="FINANCE"
        title="💰 Finance"
        subtitle="Patrimoine, budget et plan d'action"
        actionLabel="Connecter une banque"
        onAction={() => setBanksOpen(true)}
      />

      {callback === 'error' && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          La connexion bancaire a échoué. Réessaie, ou vérifie la configuration Enable Banking.
        </div>
      )}
      {callback !== 'error' && broken.length > 0 && (
        <p className="text-sm text-red-600">
          {[...new Set(broken.map(({ aspspName }) => aspspName))].join(', ')} : la synchronisation ne fonctionne plus.{' '}
          <button type="button" onClick={() => setBanksOpen(true)} className="font-medium underline">
            Voir la connexion
          </button>
        </p>
      )}

      {accounts > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[...totals].map(([currency, total]) => (
            <Tile key={currency} label={`Total ${currency}`} value={formatCurrency(total, currency)} />
          ))}
          <Tile label="Comptes suivis" value={accounts} />
        </div>
      )}

      <WealthTrends />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <BudgetCard />
        <ProjectionCard />
      </div>

      <GauthiericheCard />

      <TransactionList />

      <Modal open={banksOpen} onClose={() => setBanksOpen(false)} title="Connecter une banque">
        <BankConnections />
      </Modal>
    </div>
  )
}
