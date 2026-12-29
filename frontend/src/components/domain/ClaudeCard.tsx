// frontend/src/components/domain/ClaudeCard.tsx
//
// Accès des agents IA : contrairement aux autres connexions, c'est Claude qui
// lit Omni Eye, et non l'inverse.
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useClaudeAccesses, useRevokeClaude } from '@/hooks/useAgents'
import { CONNECTOR_URL } from '@/lib/claude'

const SECONDARY_BUTTON =
  'rounded-lg px-3 py-1.5 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50'

function ClaudeSetup() {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-4 text-sm text-gray-600">
      <div>
        <label htmlFor="connector-url" className="block font-medium text-gray-700">
          Adresse du connecteur
        </label>
        <div className="mt-1 flex gap-2">
          <input
            id="connector-url"
            readOnly
            value={CONNECTOR_URL}
            onFocus={(e) => e.target.select()}
            className="block w-full min-w-0 form-field"
          />
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(CONNECTOR_URL).then(() => setCopied(true))}
            className="btn-primary shrink-0 px-3 py-1.5"
          >
            {copied ? 'Copiée' : 'Copier'}
          </button>
        </div>
      </div>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          Une seule fois, dans Supabase : ouvre Authentication, puis OAuth Server. Active le serveur, mets{' '}
          <code>/oauth/consent</code> comme chemin d'autorisation et active l'enregistrement dynamique des applications.
          Vérifie dans URL Configuration que la Site URL est <code className="break-all">{window.location.origin}</code>.
        </li>
        <li>Dans Claude : Personnaliser, Connecteurs, puis « Ajouter un connecteur personnalisé ». Colle l'adresse.</li>
        <li>Clique sur « Connecter » : Omni Eye te demande ton accord, puis te renvoie dans Claude.</li>
      </ol>
      <a
        href="https://supabase.com/dashboard/project/_/auth/oauth-server"
        target="_blank"
        rel="noreferrer"
        className="inline-block font-medium text-brand-700 underline"
      >
        Ouvrir le réglage Supabase
      </a>
    </div>
  )
}

export function ClaudeCard() {
  // En erreur tant que le serveur OAuth n'est pas activé dans Supabase : même
  // affichage qu'un accès jamais accordé.
  const accesses = useClaudeAccesses()
  const revoke = useRevokeClaude()
  const [open, setOpen] = useState(false)
  const connected = !accesses.isError && (accesses.data?.length ?? 0) > 0

  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <div className="min-w-0">
        <h2 className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
          Claude, pour tes agents IA
          {connected && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">Connecté</span>
          )}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Turabdos lit ta page Sport et y publie ton programme. Gauthiériche lit ta page Finance et y publie ses actions. L'agent nutrition lit ta page Nutrition et y publie recettes et menu.
        </p>
        {revoke.error && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            {revoke.error.message}
          </p>
        )}
        {revoke.isSuccess && !connected && (
          <p role="status" className="mt-1 text-sm text-gray-600">
            Accès coupé. Un accès déjà ouvert s'éteint dans l'heure.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setOpen(true)} className={connected ? SECONDARY_BUTTON : 'btn-primary px-3 py-1.5'}>
          {connected ? 'Voir le réglage' : 'Connecter'}
        </button>
        {connected && (
          <button type="button" onClick={() => revoke.mutate()} disabled={revoke.isPending} className={SECONDARY_BUTTON}>
            Déconnecter
          </button>
        )}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Connecter Claude">
        <ClaudeSetup />
      </Modal>
    </section>
  )
}
