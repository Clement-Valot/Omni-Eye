// backend/src/integrations/registry.ts
//
// Ajouter une application = un fichier connecteur + une ligne ici + sa fiche
// dans frontend/src/components/domain/integrationCatalog.ts.
import { appleHealthConnector } from './appleHealth'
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

const PULL_PROVIDERS = ['garmin', 'github', 'google_calendar', 'linky', 'steam'] as const
const PUSH_PROVIDERS = ['apple_health'] as const
export type PullProvider = (typeof PULL_PROVIDERS)[number]
export type PushProvider = (typeof PUSH_PROVIDERS)[number]
export type Provider = PullProvider | PushProvider

export const CONNECTORS: Record<PullProvider, RegisteredConnector> = {
  garmin: register(garminConnector),
  github: register(githubConnector),
  google_calendar: register(googleCalendarConnector),
  linky: register(linkyConnector),
  steam: register(steamConnector),
}

export const PUSH_CONNECTORS: Record<PushProvider, PushConnector> = {
  apple_health: appleHealthConnector,
}

// Le matin, la nuit est dans Garmin et le relevé de la veille chez Enedis. Les
// autres passent la nuit : Steam attribue à la veille ce qui s'est joué depuis.
const MORNING_PROVIDERS: readonly string[] = ['garmin', 'linky']
export type SyncSlot = 'night' | 'morning'

export function syncSlot(provider: string): SyncSlot {
  return MORNING_PROVIDERS.includes(provider) ? 'morning' : 'night'
}

export function isPushProvider(value: string): value is PushProvider {
  return (PUSH_PROVIDERS as readonly string[]).includes(value)
}

export function isProvider(value: string): value is Provider {
  return (PULL_PROVIDERS as readonly string[]).includes(value) || isPushProvider(value)
}
