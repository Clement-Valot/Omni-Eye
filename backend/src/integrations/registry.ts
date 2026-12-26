// backend/src/integrations/registry.ts
//
// Ajouter une application = un fichier connecteur + une ligne ici + sa fiche
// dans frontend/src/components/domain/integrationCatalog.ts.
import { appleHealthConnector } from './appleHealth'
import { chromeBookmarksConnector } from './chromeBookmarks'
import { amazonImporter, discordImporter, linkedinImporter, tvTimeImporter, youtubeImporter } from './fileImports'
import { garminConnector } from './garmin'
import { githubConnector } from './github'
import { googleCalendarConnector } from './googleCalendar'
import { homeConnectConnector } from './homeConnect'
import { linkyConnector } from './linky'
import { notionConnector } from './notion'
import { smartLifeConnector } from './smartLife'
import { steamConnector } from './steam'
import type { Connector, DeviceAuthorization, PushConnector, SyncContext, SyncOutput } from './types'

export interface RegisteredConnector {
  parseCredentials(raw: unknown): ReturnType<Connector<unknown>['credentialsSchema']['safeParse']>
  authorize(credentials: unknown): Promise<DeviceAuthorization | null>
  exchange(credentials: unknown): Promise<unknown>
  verify(credentials: unknown): Promise<string>
  sync(context: SyncContext<unknown>): Promise<SyncOutput>
}

// Efface le type des identifiants, propre à chaque connecteur, tout en
// revalidant ce qui sort de la base avant de le lui passer.
function register<C>(connector: Connector<C>): RegisteredConnector {
  return {
    parseCredentials: (raw) => connector.credentialsSchema.safeParse(raw),
    authorize: async (raw) => (connector.authorize ? connector.authorize(raw) : null),
    exchange: async (raw) => {
      const credentials = connector.credentialsSchema.parse(raw)
      return connector.exchange ? connector.exchange(credentials) : credentials
    },
    verify: async (raw) => connector.verify(connector.credentialsSchema.parse(raw)),
    sync: async (context) =>
      connector.sync({ ...context, credentials: connector.credentialsSchema.parse(context.credentials) }),
  }
}

const PULL_PROVIDERS = ['garmin', 'github', 'google_calendar', 'home_connect', 'notion', 'smart_life', 'steam'] as const
const PUSH_PROVIDERS = ['apple_health', 'chrome_bookmarks', 'linky'] as const
const FILE_PROVIDERS = ['amazon', 'discord', 'linkedin', 'tv_time', 'youtube'] as const
export type PullProvider = (typeof PULL_PROVIDERS)[number]
export type PushProvider = (typeof PUSH_PROVIDERS)[number]
export type FileProvider = (typeof FILE_PROVIDERS)[number]
export type Provider = PullProvider | PushProvider | FileProvider

export const CONNECTORS: Record<PullProvider, RegisteredConnector> = {
  garmin: register(garminConnector),
  github: register(githubConnector),
  google_calendar: register(googleCalendarConnector),
  home_connect: register(homeConnectConnector),
  notion: register(notionConnector),
  smart_life: register(smartLifeConnector),
  steam: register(steamConnector),
}

export const PUSH_CONNECTORS: Record<PushProvider, PushConnector> = {
  apple_health: appleHealthConnector,
  chrome_bookmarks: chromeBookmarksConnector,
  linky: linkyConnector,
}

// Exports déposés à la main dans la page Connexions.
export const FILE_IMPORTERS: Record<FileProvider, PushConnector> = {
  amazon: amazonImporter,
  discord: discordImporter,
  linkedin: linkedinImporter,
  tv_time: tvTimeImporter,
  youtube: youtubeImporter,
}

// Le matin, la nuit est dans Garmin ; Smart Life s'y joint pour répartir les appels. Les autres sources passent la nuit : Steam attribue à la veille ce qui s'est joué depuis.
// Home Connect n'a pas d'historique : seule une lecture fréquente voit passer les cycles.
export type SyncSlot = 'night' | 'morning' | 'frequent'
const SLOTS: Record<string, SyncSlot> = { garmin: 'morning', smart_life: 'morning', home_connect: 'frequent' }

export function syncSlot(provider: string): SyncSlot {
  return SLOTS[provider] ?? 'night'
}

export function isPullProvider(value: string): value is PullProvider {
  return (PULL_PROVIDERS as readonly string[]).includes(value)
}

export function isFileProvider(value: string): value is FileProvider {
  return (FILE_PROVIDERS as readonly string[]).includes(value)
}

export function isPushProvider(value: string): value is PushProvider {
  return (PUSH_PROVIDERS as readonly string[]).includes(value)
}

export function isProvider(value: string): value is Provider {
  return isPullProvider(value) || isPushProvider(value) || isFileProvider(value)
}
