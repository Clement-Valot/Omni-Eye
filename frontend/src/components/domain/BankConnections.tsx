// frontend/src/components/domain/BankConnections.tsx
//
// Section "comptes bancaires liés" (Enable Banking / PSD2) — distincte de
// FinanceEntryForm : ici on connecte une banque une fois, la synchro pousse
// ensuite des Entry FINANCE automatiquement (metrics.source='enable_banking').
// Couvre uniquement les comptes de paiement (SG, Revolut) — Bourse Direct
// (woob, en local) et le reste (BUX, Linxea, Placement Direct, Iroko Zen,
// saisie manuelle) ne passent pas par ce composant.
import { FormEvent, useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import {
  useAspsps,
  useAuthorizeBankConnection,
  useBankConnections,
  useRemoveBankConnection,
  useSyncBankConnection,
} from '@/hooks/useBankConnections'
import type { BankConnectionStatus } from '@/types'

type SyncFeedback = { type: 'success' | 'error'; message: string }

const STATUS_LABELS: Record<BankConnectionStatus, string> = {
  PENDING: 'En attente de consentement',
  ACTIVE: 'Actif',
  EXPIRED: 'Consentement expiré',
  ERROR: 'Erreur',
}

const STATUS_BADGE: Record<BankConnectionStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700',
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  EXPIRED: 'bg-gray-100 text-gray-600',
  ERROR: 'bg-red-100 text-red-700',
}

export function BankConnections() {
  const [country, setCountry] = useState('FR')
  const [aspspName, setAspspName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [connectOpen, setConnectOpen] = useState(false)
  // Feedback de synchro par connexion — avant ce correctif, un échec ou un
  // succès "vide" (0 solde retourné) étaient totalement silencieux côté UI :
  // `void sync.mutateAsync(...)` avalait l'erreur, et aucune ligne
  // n'indiquait qu'un compte synchronisé n'avait renvoyé aucun solde
  // (corrigé le 2026-08-23, suite à "je ne vois aucune données").
  const [syncFeedback, setSyncFeedback] = useState<Record<string, SyncFeedback>>({})

  const { data: aspsps, isLoading: isLoadingAspsps } = useAspsps(country)
  const { data: connections, isLoading, isError } = useBankConnections()
  const authorize = useAuthorizeBankConnection()
  const sync = useSyncBankConnection()
  const remove = useRemoveBankConnection()

  const handleSync = async (id: string) => {
    setSyncFeedback((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    try {
      const result = await sync.mutateAsync(id)
      const balanceCount = result.balances.length
      setSyncFeedback((prev) => ({
        ...prev,
        [id]:
          balanceCount > 0
            ? {
                type: 'success',
                message: `${balanceCount} compte(s) synchronisé(s), ${result.transactionsUpserted} transaction(s).`,
              }
            : {
                type: 'error',
                message:
                  "Connexion active mais aucun solde retourné par la banque (0 compte). Vérifie les logs serveur — probable souci de format de réponse Enable Banking.",
              },
      }))
    } catch (err) {
      setSyncFeedback((prev) => ({
        ...prev,
        [id]: {
          type: 'error',
          message: err instanceof Error ? err.message : 'Échec de la synchronisation',
        },
      }))
    }
  }

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!aspspName.trim()) {
      setError('Sélectionne une banque')
      return
    }

    try {
      // Redirection pleine page vers Enable Banking → banque → retour sur
      // /finance : pas de callback en mémoire possible, l'utilisateur quitte
      // l'app le temps du consentement PSD2.
      const redirectUrl = await authorize.mutateAsync({ aspspName: aspspName.trim(), aspspCountry: country })
      window.location.href = redirectUrl
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la connexion')
    }
  }

  return (
    <div className="space-y-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
            Comptes bancaires liés
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Synchronisation automatique via Enable Banking (PSD2) — comptes de paiement uniquement.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConnectOpen(true)}
          className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
        >
          Connecter une banque
        </button>
      </div>


      {isLoading && (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-red-600">Impossible de charger les connexions bancaires.</p>
      )}

      {!isLoading && !isError && connections && connections.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {connections.map((connection) => (
            <li key={connection.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-800">{connection.aspspName}</p>
                <p className="text-xs text-gray-500">
                  {connection.lastSyncedAt
                    ? `Dernière synchro : ${new Date(connection.lastSyncedAt).toLocaleString('fr-FR')}`
                    : 'Jamais synchronisé'}
                  {connection.status === 'ERROR' && connection.lastError && (
                    <span className="text-red-600"> · {connection.lastError}</span>
                  )}
                </p>
                {syncFeedback[connection.id] && (
                  <p
                    className={`mt-1 text-xs ${
                      syncFeedback[connection.id].type === 'success' ? 'text-emerald-600' : 'text-red-600'
                    }`}
                  >
                    {syncFeedback[connection.id].message}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[connection.status]}`}
                >
                  {STATUS_LABELS[connection.status]}
                </span>
                <button
                  onClick={() => void handleSync(connection.id)}
                  disabled={connection.status !== 'ACTIVE' || sync.isPending}
                  className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Synchroniser
                </button>
                <button
                  onClick={() => void remove.mutateAsync(connection.id)}
                  disabled={remove.isPending}
                  className="icon-btn hover:text-red-600"
                  title="Déconnecter"
                  aria-label="Déconnecter"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isLoading && !isError && connections && connections.length === 0 && (
        <p className="py-2 text-sm text-gray-400">Aucun compte bancaire lié pour le moment.</p>
      )}

      <Modal open={connectOpen} onClose={() => setConnectOpen(false)} title="Connecter une banque">
        <p className="mb-4 text-sm text-gray-500">
          Tu vas être redirigé vers ta banque pour donner ton consentement (PSD2), puis ramené ici.
        </p>
        <form onSubmit={(e) => void handleConnect(e)} className="space-y-4">
          <div>
            <label htmlFor="bank-country" className="block text-xs font-medium text-gray-700">
              Pays
            </label>
            <select
              id="bank-country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value)
                setAspspName('')
              }}
              className="mt-1 block w-full form-field"
            >
              <option value="FR">France</option>
            </select>
          </div>

          <div>
            <label htmlFor="bank-name" className="block text-xs font-medium text-gray-700">
              Banque
            </label>
            <input
              id="bank-name"
              type="text"
              list="aspsp-suggestions"
              value={aspspName}
              onChange={(e) => setAspspName(e.target.value)}
              placeholder={isLoadingAspsps ? 'Chargement des banques…' : 'Société Générale, Revolut…'}
              className="mt-1 block w-full form-field"
            />
            <datalist id="aspsp-suggestions">
              {aspsps?.map((aspsp) => (
                <option key={aspsp.name} value={aspsp.name} />
              ))}
            </datalist>
          </div>

          {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

          <button
            type="submit"
            disabled={authorize.isPending}
            className="w-full btn-primary px-4 py-2.5"
          >
            {authorize.isPending ? 'Redirection vers la banque…' : 'Connecter'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
