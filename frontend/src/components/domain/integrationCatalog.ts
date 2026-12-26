// frontend/src/components/domain/integrationCatalog.ts
//
// Fiches des applications connectables. `provider` et les noms de champs
// suivent les connecteurs du back (backend/src/integrations/).
import type { Accent, FileProvider, IntegrationProvider } from '@/types'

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
  // Vide : l'application envoie elle-même ses données (PushSetup), ou son
  // export est déposé à la main (FileImport).
  fields: IntegrationField[]
  // Accès à valider sur le site de l'application, après la saisie des champs.
  needsApproval?: boolean
  // Import de fichier : ce qui est enregistré dans Omni Eye.
  privacy?: string
}

const FILE_PROVIDERS: readonly IntegrationProvider[] = ['amazon', 'discord', 'linkedin', 'tv_time', 'youtube']

export function isFileProvider(provider: IntegrationProvider): provider is FileProvider {
  return FILE_PROVIDERS.includes(provider)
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
    accents: [], // aucun domaine : page Agenda
    imports: 'Tous tes rendez-vous, passés et à venir, dans la page Agenda',
    help: "Sur ordinateur, ouvre les paramètres de Google Agenda, choisis ton agenda à gauche, puis « Intégrer l'agenda ». Copie l'adresse SECRÈTE au format iCal, pas l'adresse publique. Pour plusieurs agendas, sépare les adresses par un espace.",
    helpUrl: 'https://calendar.google.com/calendar/r/settings',
    helpLabel: 'Ouvrir les paramètres Google Agenda',
    fields: [{ name: 'urls', label: 'Adresse secrète au format iCal', secret: true }],
  },
  {
    provider: 'chrome_bookmarks',
    name: 'Favoris Chrome',
    accents: [], // aucun domaine : page Favoris
    imports: 'Sites enregistrés et nombre de visites, dans la page Favoris',
    help: "À faire sur ton ordinateur. Google ne laisse lire les favoris et l'historique que par une extension : Omni Eye en prépare une, privée et gratuite. Seules les visites de tes favoris sont envoyées, le reste de ton historique ne quitte pas ton ordinateur.",
    helpUrl: 'https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=fr#load-unpacked',
    helpLabel: 'Aide de Google pour charger une extension',
    fields: [],
  },
  {
    provider: 'linky',
    name: 'Linky (TotalEnergies)',
    accents: ['APARTMENT'],
    imports: "Consommation d'électricité par jour",
    help: "Active d'abord la collecte de ta consommation horaire dans ton compte Enedis. Donne ensuite ton accord sur Conso API, un service gratuit et indépendant, et copie le jeton affiché. Un raccourci sur ton iPhone enverra le relevé chaque jour : Conso API bloque les serveurs comme celui d'Omni Eye.",
    helpUrl: 'https://conso.boris.sh',
    helpLabel: 'Obtenir le jeton Conso API',
    fields: [],
  },
  {
    provider: 'smart_life',
    name: 'Smart Life',
    accents: ['APARTMENT'],
    imports: 'Température et humidité par jour',
    help: "Sur platform.tuya.com, crée un projet cloud avec le centre de données Europe et active IoT Core dans « Service API ». Dans « Devices », relie ton compte en scannant le QR code avec l'app Smart Life. Copie ensuite les deux clés de la page « Overview ». L'essai gratuit dure environ un mois : prolonge-le dans « Cloud Services » avant sa fin.",
    helpUrl: 'https://platform.tuya.com/cloud',
    helpLabel: 'Ouvrir la plateforme Tuya',
    fields: [
      { name: 'accessId', label: 'Access ID', secret: false },
      { name: 'accessSecret', label: 'Access Secret', secret: true },
    ],
  },
  {
    provider: 'home_connect',
    name: 'Siemens Home Connect',
    accents: ['APARTMENT'],
    imports: 'Cycles du lave-vaisselle, à partir de la connexion',
    help: "Crée un compte développeur individuel gratuit avec l'e-mail de ton app Home Connect, en minuscules, et coche l'option Data Act. Enregistre une application de type « Device Flow », puis attends 15 minutes avant de copier ses deux clés ici.",
    helpUrl: 'https://developer.home-connect.com/applications',
    helpLabel: 'Ouvrir le portail Home Connect',
    fields: [
      { name: 'clientId', label: 'Client ID', secret: false },
      { name: 'clientSecret', label: 'Client Secret', secret: true },
    ],
    needsApproval: true,
  },
  {
    provider: 'notion',
    name: 'Notion',
    accents: ['APARTMENT'],
    imports: 'Travaux et achats de ta page Appartement, en lecture seule',
    help: "Crée une connexion « Omni Eye » avec un jeton d'accès (API token) et ne lui laisse que la lecture du contenu. Dans son onglet « Content access », ajoute ta page Appartement. Copie ici le jeton, puis l'adresse de la page.",
    helpUrl: 'https://app.notion.com/developers/connections',
    helpLabel: 'Créer la connexion Notion',
    fields: [
      { name: 'token', label: "Jeton d'accès", secret: true },
      { name: 'page', label: 'Adresse de la page', placeholder: 'https://app.notion.com/p/…', secret: false },
    ],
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
  {
    provider: 'youtube',
    name: 'YouTube',
    accents: ['LEISURE'],
    imports: 'Nombre de vidéos et de morceaux par jour',
    help: "Dans Google Takeout, clique sur « Tout désélectionner », puis coche « YouTube et YouTube Music ». Ouvre « Plusieurs formats » et choisis JSON pour l'historique : le format HTML, proposé par défaut, n'est pas lisible ici. Dans la liste des données YouTube, ne garde que l'historique.",
    helpUrl: 'https://takeout.google.com',
    helpLabel: 'Ouvrir Google Takeout',
    fields: [],
    privacy: 'Seul le nombre de vidéos par jour est enregistré, pas les titres.',
  },
  {
    provider: 'tv_time',
    name: 'TV Time',
    accents: ['LEISURE'],
    imports: 'Films vus, séries en cours et titres à voir',
    help: "Exporte ta sauvegarde depuis l'app TV Time, puis dépose ici le fichier tvtime-backup.json. Refais-le de temps en temps : la sauvegarde ne garde que le dernier épisode vu de chaque série.",
    helpUrl: 'https://tv-time.org',
    helpLabel: 'Ouvrir le site de TV Time',
    fields: [],
    privacy:
      'Pour retrouver les titres, les identifiants des films et séries sont envoyés à Wikidata, sans rien sur toi. Un jour où plus de 15 titres ont été cochés est traité comme une reprise d’historique, sans date.',
  },
  {
    provider: 'discord',
    name: 'Discord',
    accents: ['LEISURE'],
    imports: 'Nombre de messages envoyés par jour',
    help: "Dans Discord, ouvre Paramètres, puis « Données et confidentialité », et demande tes données en gardant les messages. Le paquet arrive par e-mail, au plus tard sous 30 jours. Dépose-le sans le décompresser.",
    helpUrl: 'https://support.discord.com/hc/en-us/articles/360004957991',
    helpLabel: "Lire l'aide de Discord",
    fields: [],
    privacy: 'Seul le nombre de messages par jour est enregistré, ni leur contenu ni leurs destinataires.',
  },
  {
    provider: 'amazon',
    name: 'Amazon',
    accents: ['LEISURE'],
    imports: 'Commandes : date, articles et montant payé',
    help: "Dans la page « Demander vos informations » d'Amazon, choisis « Vos commandes » dans la liste, puis confirme la demande dans l'e-mail reçu. L'archive arrive entre quelques heures et un mois plus tard. Dépose-la sans la décompresser.",
    helpUrl: 'https://www.amazon.fr/hz/privacy-central/data-requests/preview.html',
    helpLabel: 'Demander mes données à Amazon',
    fields: [],
    privacy: 'Seuls la date, les articles et le montant sont enregistrés, ni tes adresses ni tes moyens de paiement. Les remboursements ne sont pas déduits.',
  },
  {
    provider: 'linkedin',
    name: 'LinkedIn',
    accents: ['PERSONAL_DEVELOPMENT'],
    imports: 'Publications, commentaires, réactions et nouvelles relations par jour',
    help: "Sur ordinateur, ouvre Préférences et confidentialité, puis « Obtenir une copie de vos données », et demande l'archive complète. Un premier fichier arrive en quelques minutes avec tes relations, un second sous 24 à 48 heures avec tes publications. Dépose les deux, sans les décompresser. Les liens expirent au bout de 72 heures.",
    helpUrl: 'https://www.linkedin.com/mypreferences/d/download-my-data',
    helpLabel: 'Demander mes données à LinkedIn',
    fields: [],
    privacy: 'Seuls des nombres par jour sont enregistrés, ni les noms de tes relations ni tes textes.',
  },
]
