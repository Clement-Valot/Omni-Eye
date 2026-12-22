// frontend/src/components/domain/integrationCatalog.ts
//
// Fiches des applications connectables. `provider` et les noms de champs
// suivent les connecteurs du back (backend/src/integrations/).
import type { Accent, IntegrationProvider } from '@/types'

export interface IntegrationField {
  name: string
  label: string
  placeholder?: string
  secret: boolean
}

export interface IntegrationInfo {
  provider: IntegrationProvider
  name: string
  accents: Accent[]
  imports: string
  help: string
  helpUrl: string
  helpLabel: string
  fields: IntegrationField[]
}

export const INTEGRATIONS: IntegrationInfo[] = [
  {
    provider: 'garmin',
    name: 'Garmin Connect',
    accents: ['SPORT', 'HEALTH'],
    imports: 'Activités sportives et durée de sommeil',
    help: 'Crée une clé personnelle dans Garmin Connect. Choisis la plus longue durée : Garmin la limite à un an.',
    helpUrl: 'https://developer.garmin.com/gc-developer-program/personal/personal-api/',
    helpLabel: 'Créer la clé Garmin',
    fields: [{ name: 'apiKey', label: 'Clé API personnelle', secret: true }],
  },
  {
    provider: 'github',
    name: 'GitHub',
    accents: ['PERSONAL_DEVELOPMENT'],
    imports: 'Commits par projet et par jour',
    help: 'Crée un jeton limité à la lecture. Pour compter les dépôts privés, donne-lui accès à leurs métadonnées et à leur contenu, en lecture seule.',
    helpUrl: 'https://github.com/settings/personal-access-tokens/new',
    helpLabel: 'Créer le jeton GitHub',
    fields: [{ name: 'token', label: "Jeton d'accès personnel", placeholder: 'github_pat_…', secret: true }],
  },
  {
    provider: 'steam',
    name: 'Steam',
    accents: ['LEISURE'],
    imports: 'Temps de jeu par jeu et par jour, à partir de la connexion',
    help: 'Les « Détails des jeux » de ton profil doivent être publics. Le temps joué avant la connexion ne peut pas être daté.',
    helpUrl: 'https://steamcommunity.com/dev/apikey',
    helpLabel: 'Créer la clé Steam',
    fields: [
      { name: 'apiKey', label: 'Clé Web API', secret: true },
      { name: 'steamId', label: 'SteamID64', placeholder: '7656119…', secret: false },
    ],
  },
]
