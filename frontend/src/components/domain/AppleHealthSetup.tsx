// frontend/src/components/domain/AppleHealthSetup.tsx
//
// Guide de construction du raccourci iOS qui envoie les mesures. iOS n'importe
// que des raccourcis signés par Apple : impossible d'en proposer un tout fait.
// Le format envoyé est lu par backend/src/integrations/appleHealth.ts.
import { useState } from 'react'
import { useConnectIntegration } from '@/hooks/useIntegrations'
import type { IntegrationInfo } from './integrationCatalog'

const MEASURES = [
  { type: 'Poids', key: 'poids' },
  { type: 'Pourcentage de masse grasse', key: 'graisse' },
  { type: 'Nombre de pas', key: 'pas', extra: ', grouper par Jour' },
]

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const id = `apple-health-${label}`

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

export function AppleHealthSetup({ info }: { info: IntegrationInfo }) {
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
      <CopyField label="Adresse" value={`${window.location.origin}/api/integrations/apple_health/ingest`} />
      <CopyField label="Clé (en-tête Authorization)" value={`Bearer ${token}`} />

      <p>
        Dans l'app Raccourcis, crée un raccourci avec les actions ci-dessous. Les noms peuvent varier un peu selon ta
        version d'iOS.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        {MEASURES.map(({ type, key, extra }) => (
          <li key={key}>
            <strong className="font-medium text-gray-900">{type}</strong>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>
                « Rechercher des échantillons de santé » : type {type}, date de début dans les 7 derniers jours
                {extra}.
              </li>
              <li>« Répéter avec chaque » sur ces échantillons.</li>
              <li>
                Dans la boucle, « Texte » : <code>Date de début|Valeur</code>, deux variables de l'élément répété. Date
                au format ISO 8601, heure comprise.
              </li>
            </ul>
          </li>
        ))}
        <li>
          <strong className="font-medium text-gray-900">Envoi</strong>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>« Obtenir le contenu de l'URL » avec l'adresse, méthode POST.</li>
            <li>
              En-tête <code>Authorization</code> : la clé copiée.
            </li>
            <li>
              Corps JSON, trois champs Texte nommés <code>poids</code>, <code>graisse</code> et <code>pas</code>. Mets
              dans chacun les « Résultats de la répétition » de sa boucle.
            </li>
          </ul>
        </li>
      </ol>
      <p>
        Lance-le une fois et autorise l'accès à Santé. Puis, dans l'onglet Automatisation, choisis App, FitGo, « Est
        fermé » et l'exécution immédiate : chaque pesée partira toute seule. L'iPhone doit être déverrouillé.
      </p>
    </div>
  )
}
