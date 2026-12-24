// backend/src/integrations/registry.ts
//
// Ajouter une application = un fichier connecteur + une ligne ici + sa fiche
// dans frontend/src/components/domain/integrationCatalog.ts.
import { appleHealthConnector } from './appleHealth'
import { amazonImporter, discordImporter, linkedinImporter, youtubeImporter } from './fileImports'
import { garminConnector } from './garmin'
import { githubConnector } from './github'
import { googleCalendarConnector } from './googleCalendar'
import { linkyConnector } from './linky'
import { steamConnector } from './steam'
import type { Connector, PushConnector, SyncContext, SyncOutput } from './types'

export interface RegisteredConnector {
  parseCredentials(raw: unknown): ReturnType<Connector<unknown>['credentialsSchema']['safeParse']>
  verify(credentials: unknown): Promise<string>
  sync(context: SyncContext<unknown>): Promise<SyncOutput>
}

// Efface le type des identifiants, propre à chaque connecteur, tout en
// revalidant ce qui sort de la base avant de le lui passer.
function register<C>(connector: Connector<C>): RegisteredConnector {
  return {
    parseCredentials: (raw) => connector.credentialsSchema.safeParse(raw),
    verify: async (raw) => connector.verify(connector.credentialsSchema.parse(raw)),
    sync: async (context) =>
      connector.sync({ ...context, credentials: connector.credentialsSchema.parse(context.credentials) }),
  }
}

const PULL_PROVIDERS = ['garmin', 'github', 'google_calendar', 'steam'] as const
const PUSH_PROVIDERS = ['apple_health', 'linky'] as const
const FILE_PROVIDERS = ['amazon', 'discord', 'linkedin', 'youtube'] as const
export type PullProvider = (typeof PULL_PROVIDERS)[number]
export type PushProvider = (typeof PUSH_PROVIDERS)[number]
export type FileProvider = (typeof FILE_PROVIDERS)[number]
export type Provider = PullProvider | PushProvider | FileProvider

export const CONNECTORS: Record<PullProvider, RegisteredConnector> = {
  garmin: register(garminConnector),
  github: register(githubConnector),
  google_calendar: register(googleCalendarConnector),
  steam: register(steamConnector),
}

export const PUSH_CONNECTORS: Record<PushProvider, PushConnector> = {
  apple_health: appleHealthConnector,
  linky: linkyConnector,
}

// Exports déposés à la main dans la page Connexions.
export const FILE_IMPORTERS: Record<FileProvider, PushConnector> = {
  amazon: amazonImporter,
  discord: discordImporter,
  linkedin: linkedinImporter,
  youtube: youtubeImporter,
}

// Le matin, la nuit est dans Garmin. Les autres sources passent la nuit : Steam attribue à la veille ce qui s'est joué depuis.
const MORNING_PROVIDERS: readonly string[] = ['garmin']
export type SyncSlot = 'night' | 'morning'

export function syncSlot(provider: string): SyncSlot {
  return MORNING_PROVIDERS.includes(provider) ? 'morning' : 'night'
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
