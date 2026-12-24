// frontend/src/components/domain/AppleHealthSetup.tsx
//
// Raccourci iOS qui envoie les mesures d'Apple Health. Format lu par
// backend/src/integrations/appleHealth.ts.
import type { IntegrationInfo } from './integrationCatalog'
import { PushSetup } from './PushSetup'

const MEASURES = [
  { type: 'Poids', key: 'poids' },
  { type: 'Pourcentage de masse grasse', key: 'graisse' },
]

export function AppleHealthSetup({ info }: { info: IntegrationInfo }) {
  return (
    <PushSetup info={info}>
      <p>
        Dans l'app Raccourcis, crée un raccourci avec les actions ci-dessous. Les noms peuvent varier un peu selon ta
        version d'iOS.
      </p>
      <ol className="list-decimal space-y-3 pl-5">
        {MEASURES.map(({ type, key }) => (
          <li key={key}>
            <strong className="font-medium text-gray-900">{type}</strong>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>« Rechercher des échantillons de santé » : type {type}, date de début dans les 7 derniers jours.</li>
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
            <li>« Obtenir le contenu de l'URL » avec l'adresse Omni Eye, méthode POST.</li>
            <li>
              En-tête <code>Authorization</code> : la clé copiée.
            </li>
            <li>
              Corps JSON, deux champs Texte nommés <code>poids</code> et <code>graisse</code>. Mets dans chacun les
              « Résultats de la répétition » de sa boucle.
            </li>
          </ul>
        </li>
      </ol>
      <p>
        Lance-le une fois et autorise l'accès à Santé. Puis, dans l'onglet Automatisation, choisis App, FitGo, « Est
        fermé » et l'exécution immédiate : chaque pesée partira toute seule. L'iPhone doit être déverrouillé.
      </p>
    </PushSetup>
  )
}
