// backend/src/integrations/registry.ts
//
// Ajouter une application = un fichier connecteur + une ligne ici + sa fiche
// dans frontend/src/components/domain/integrationCatalog.ts.
import { appleHealthConnector } from './appleHealth'
import { garminConnector } from './garmin'
import { githubConnector } from './github'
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

const PULL_PROVIDERS = ['garmin', 'github', 'steam'] as const
const PUSH_PROVIDERS = ['apple_health'] as const
export type PullProvider = (typeof PULL_PROVIDERS)[number]
export type PushProvider = (typeof PUSH_PROVIDERS)[number]
export type Provider = PullProvider | PushProvider

export const CONNECTORS: Record<PullProvider, RegisteredConnector> = {
  garmin: register(garminConnector),
  github: register(githubConnector),
  steam: register(steamConnector),
}

export const PUSH_CONNECTORS: Record<PushProvider, PushConnector> = {
  apple_health: appleHealthConnector,
}

export function isPushProvider(value: string): value is PushProvider {
  return (PUSH_PROVIDERS as readonly string[]).includes(value)
}

export function isProvider(value: string): value is Provider {
  return (PULL_PROVIDERS as readonly string[]).includes(value) || isPushProvider(value)
}
