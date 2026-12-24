// frontend/src/components/domain/LinkySetup.tsx
//
// Raccourci iOS qui lit Conso API puis transmet la réponse à Omni Eye. Format
// lu par backend/src/integrations/linky.ts.
import { useState } from 'react'
import type { IntegrationInfo } from './integrationCatalog'
import { CopyField, PushSetup } from './PushSetup'

// Le jeton contient le numéro du compteur (PRM). Il reste dans cette page.
function meterOf(token: string): string | null {
  try {
    const base64 = token.trim().split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { sub } = JSON.parse(atob(base64)) as { sub?: unknown }
    const meter: unknown = Array.isArray(sub) ? sub[0] : null
    return typeof meter === 'string' && /^\d{14}$/.test(meter) ? meter : null
  } catch {
    return null
  }
}

function ConsoFields() {
  const [token, setToken] = useState('')
  const meter = meterOf(token)

  return (
    <>
      <div>
        <label htmlFor="linky-token" className="block text-xs font-medium text-gray-700">
          Ton jeton Conso API (pour préparer l'adresse, il n'est pas envoyé)
        </label>
        <input
          id="linky-token"
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="mt-1 block w-full form-field"
        />
        {token && !meter && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            Jeton illisible : copie-le en entier.
          </p>
        )}
      </div>
      {meter && (
        <>
          <CopyField
            label="Adresse Conso API"
            value={`https://conso.boris.sh/api/consommation_quotidienne?pointId=${meter}&dateDebut=DEBUT&dateFin=FIN`}
          />
          <CopyField label="Clé Conso API (en-tête Authorization)" value={`Bearer ${token.trim()}`} />
        </>
      )}
    </>
  )
}

export function LinkySetup({ info }: { info: IntegrationInfo }) {
  return (
    <PushSetup info={info}>
      <ConsoFields />
      <p>
        Dans l'app Raccourcis, crée un raccourci avec ces trois actions. Les noms peuvent varier un peu selon ta version
        d'iOS.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          <strong className="font-medium text-gray-900">« Ajuster la date »</strong> : soustraire 7 jours à la date
          actuelle.
        </li>
        <li>
          <strong className="font-medium text-gray-900">« Obtenir le contenu de l'URL »</strong>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>
              Colle l'adresse Conso API. Remplace <code>DEBUT</code> par la variable « Date ajustée » et <code>FIN</code>{' '}
              par « Date actuelle ».
            </li>
            <li>
              Touche chaque variable : format de date personnalisé <code>yyyy-MM-dd</code>.
            </li>
            <li>
              Méthode GET, en-tête <code>Authorization</code> : la clé Conso API.
            </li>
          </ul>
        </li>
        <li>
          <strong className="font-medium text-gray-900">« Obtenir le contenu de l'URL »</strong>, une seconde fois
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>
              Adresse Omni Eye, méthode POST, en-tête <code>Authorization</code> : la clé Omni Eye.
            </li>
            <li>
              Corps JSON, un champ Texte nommé <code>releves</code> qui contient le résultat de l'action 2.
            </li>
          </ul>
        </li>
      </ol>
      <p>
        Lance-le une fois, puis vérifie ici qu'un envoi est reçu. Dans l'onglet Automatisation, choisis ensuite « Heure
        de la journée », vers 9 h 40, chaque jour, avec l'exécution immédiate. N'en fais pas plus d'un par jour : Conso
        API bloque les abus.
      </p>
    </PushSetup>
  )
}
