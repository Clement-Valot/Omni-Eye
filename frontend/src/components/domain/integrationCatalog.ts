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
  // Vide : l'application envoie elle-même ses données (AppleHealthSetup).
  fields: IntegrationField[]
}

export const INTEGRATIONS: IntegrationInfo[] = [
  {
    provider: 'garmin',
    name: 'Garmin Connect',
    accents: ['SPORT', 'HEALTH'],
    imports: 'Séances, sommeil, pas, body battery, stress, fréquence cardiaque, calories et minutes intensives',
    help: 'Crée une clé personnelle dans Garmin Connect. Choisis la plus longue durée : Garmin la limite à un an.',
    helpUrl: 'https://developer.garmin.com/gc-developer-program/personal/personal-api/',
    helpLabel: 'Créer la clé Garmin',
    fields: [{ name: 'apiKey', label: 'Clé API personnelle', secret: true }],
  },
  {
    provider: 'apple_health',
    name: 'Apple Health et FitGo',
    accents: ['HEALTH'],
    imports: 'Poids et masse grasse',
    help: "Apple n'ouvre Santé qu'aux apps de l'iPhone. Un raccourci gratuit lit tes mesures et les envoie ici. FitGo passe par le même chemin, s'il est autorisé à écrire dans Santé.",
    helpUrl: 'https://support.apple.com/fr-fr/guide/shortcuts/welcome/ios',
    helpLabel: "Guide de l'app Raccourcis",
    fields: [],
  },
  {
    provider: 'github',
    name: 'GitHub',
    accents: ['PERSONAL_DEVELOPMENT'],
    imports: 'Commits par projet et par jour',
    help: 'Crée un jeton à granularité fine : choisis les dépôts à suivre, publics ou privés, puis la permission « Contents » en lecture seule.',
    helpUrl: 'https://github.com/settings/personal-access-tokens/new',
    helpLabel: 'Créer le jeton GitHub',
    fields: [{ name: 'token', label: "Jeton d'accès personnel", placeholder: 'github_pat_…', secret: true }],
  },
  {
    provider: 'google_calendar',
    name: 'Google Agenda',
    accents: [], // aucun domaine : affiché sur le Dashboard
    imports: 'Rendez-vous des sept prochains jours, affichés sur le Dashboard',
    help: "Sur ordinateur, ouvre les paramètres de Google Agenda, choisis ton agenda à gauche, puis « Intégrer l'agenda ». Copie l'adresse SECRÈTE au format iCal, pas l'adresse publique. Pour plusieurs agendas, sépare les adresses par un espace.",
    helpUrl: 'https://calendar.google.com/calendar/r/settings',
    helpLabel: 'Ouvrir les paramètres Google Agenda',
    fields: [{ name: 'urls', label: 'Adresse secrète au format iCal', secret: true }],
  },
  {
    provider: 'linky',
    name: 'Linky (TotalEnergies)',
    accents: ['APARTMENT'],
    imports: "Consommation d'électricité par jour",
    help: "Active d'abord la collecte de ta consommation horaire dans ton compte Enedis. Donne ensuite ton accord sur Conso API, un service gratuit et indépendant qui relaie Enedis, et copie le jeton affiché. Fonctionne avec tous les fournisseurs.",
    helpUrl: 'https://conso.boris.sh',
    helpLabel: 'Obtenir le jeton Conso API',
    fields: [{ name: 'token', label: 'Jeton Conso API', secret: true }],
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
