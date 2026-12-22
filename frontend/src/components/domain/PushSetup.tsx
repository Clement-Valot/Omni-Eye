// frontend/src/components/domain/PushSetup.tsx
//
// Réglage des sources envoyées par un raccourci iOS : création de la clé
// d'envoi, puis guide de construction. iOS n'importe que des raccourcis signés
// par Apple : impossible d'en proposer un tout fait.
import { useState, type ReactNode } from 'react'
import { useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const id = `copy-${label}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      setCopied(false) // Presse-papiers refusé : le champ reste sélectionnable.
    }
  }

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-700">
        {label}
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={id}
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="block w-full min-w-0 form-field"
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="shrink-0 rounded-lg px-3 text-sm font-medium text-gray-700 ring-1 ring-gray-300 hover:bg-gray-50"
        >
          {copied ? 'Copié' : 'Copier'}
        </button>
      </div>
    </div>
  )
}

export function PushSetup({ info, children }: { info: IntegrationInfo; children: ReactNode }) {
  const connect = useConnectIntegration()
  const token = connect.data?.token

  if (!token) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-500">{info.help}</p>
        <a
          href={info.helpUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm font-medium text-brand-700 underline"
        >
          {info.helpLabel}
        </a>
        <p className="text-sm text-gray-500">
          Ouvre cette page sur ton iPhone pour copier la clé directement. Si un raccourci existe déjà, il faudra y
          remplacer l'ancienne clé.
        </p>
        {connect.error && (
          <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {connect.error.message}
          </div>
        )}
        <button
          type="button"
          onClick={() => connect.mutate({ provider: info.provider, credentials: {} })}
          disabled={connect.isPending}
          className="w-full btn-primary px-4 py-2.5"
        >
          {connect.isPending ? 'Création…' : 'Créer la clé'}
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4 text-sm text-gray-600">
      <p>La clé ne sera plus affichée après la fermeture de cette fenêtre : copie-la d'abord dans l'app Notes.</p>
      <CopyField label="Adresse Omni Eye" value={`${window.location.origin}/api/integrations/${info.provider}/ingest`} />
      <CopyField label="Clé Omni Eye (en-tête Authorization)" value={`Bearer ${token}`} />
      {children}
    </div>
  )
}
