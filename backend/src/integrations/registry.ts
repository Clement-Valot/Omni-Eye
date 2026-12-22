// backend/src/integrations/registry.ts
//
// Ajouter une application = un fichier connecteur + une ligne ici + sa fiche
// dans frontend/src/components/domain/integrationCatalog.ts.
import { garminConnector } from './garmin'
import { githubConnector } from './github'
import { steamConnector } from './steam'
import type { Connector, SyncContext, SyncOutput } from './types'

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

export const PROVIDERS = ['garmin', 'github', 'steam'] as const
export type Provider = (typeof PROVIDERS)[number]

export const CONNECTORS: Record<Provider, RegisteredConnector> = {
  garmin: register(garminConnector),
  github: register(githubConnector),
  steam: register(steamConnector),
}

export function isProvider(value: string): value is Provider {
  return (PROVIDERS as readonly string[]).includes(value)
}
