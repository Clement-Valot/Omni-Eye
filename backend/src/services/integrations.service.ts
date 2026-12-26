// backend/src/services/integrations.service.ts
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Prisma, type Integration } from '../generated/prisma/client'
import {
  CONNECTORS,
  FILE_IMPORTERS,
  isFileProvider,
  isPullProvider,
  PUSH_CONNECTORS,
  syncSlot,
  type FileProvider,
  type Provider,
  type PullProvider,
  type PushProvider,
  type SyncSlot,
} from '../integrations/registry'
import { visitedBookmarks, type VisitedBookmark } from '../integrations/chromeBookmarks'
import { downloadCalendars } from '../integrations/googleCalendar'
import { fetchSitePreview, type SitePreview } from '../integrations/sitePreview'
import { pageIdOf, readTodo, type TodoItem } from '../integrations/notion'
import type { DeviceAuthorization, ExternalEntry } from '../integrations/types'
import { decryptJson, encryptJson } from '../lib/crypto'
import { appError } from '../lib/errors'
import { db } from '../lib/prisma'
import type { AppError } from '../middleware/errorHandler'
import { METRICS_SCHEMAS } from '../types/metrics'
import { AGENT_PROVIDER_PREFIX } from './agents.service'
import { CHORES_PROVIDER } from './chores.service'
import { INVESTMENTS_PROVIDER } from './investments.service'
import { NOTES_PROVIDER } from './notes.service'
import { PUSH_PROVIDER } from './notifications.service'
import { PORTFOLIO_PROVIDERS } from './portfolio.service'

const DAY_MS = 86_400_000
// Première synchro : un mois d'historique (31 jours au plus par appel Garmin).
const INITIAL_WINDOW_DAYS = 30
// Ensuite, une semaine est relue : montre synchronisée en retard, commits
// poussés après coup, cron manqué.
const OVERLAP_DAYS = 7

// Champs exposés au front : ni identifiants (même chiffrés) ni curseur.
const PUBLIC_FIELDS = {
  provider: true,
  accountLabel: true,
  status: true,
  lastSyncedAt: true,
  lastError: true,
} satisfies Prisma.IntegrationSelect

export interface Agenda {
  connected: boolean
  // Un export iCal complet par agenda, analysé par le navigateur.
  calendars: string[]
}

// Listes à cocher de la page Notion de l'appartement.
export interface TodoList {
  url: string
  items: TodoItem[]
}

export interface SyncResult {
  created: number
  updated: number
}

function credentialsContext(userId: string, provider: string): string {
  return `${userId}:${provider}`
}

// Jeton d'envoi : aléatoire sur 256 bits, donc une empreinte simple suffit (pas
// besoin d'un hachage lent, fait pour les mots de passe). Il ne permet que
// d'écrire des mesures, jamais de lire.
function hashToken(secret: string): string {
  return `sha256.${createHash('sha256').update(secret).digest('hex')}`
}

function sameHash(a: string, b: string): boolean {
  const [left, right] = [Buffer.from(a), Buffer.from(b)]
  return left.length === right.length && timingSafeEqual(left, right)
}

function windowStart(lastSyncedAt: Date | null, now: Date): string {
  const oldest = now.getTime() - INITIAL_WINDOW_DAYS * DAY_MS
  const start = lastSyncedAt ? Math.max(lastSyncedAt.getTime() - OVERLAP_DAYS * DAY_MS, oldest) : oldest
  return new Date(start).toISOString().slice(0, 10)
}

// Seuls les messages prévus (appError) sont montrés ; le reste part aux logs.
function publicMessage(err: unknown): string {
  const known = err instanceof Error && (err as AppError).statusCode !== undefined
  return known ? err.message : 'Erreur interne pendant la synchronisation'
}

async function saveEntries(userId: string, source: Provider, incoming: ExternalEntry[]): Promise<SyncResult> {
  const result: SyncResult = { created: 0, updated: 0 }
  if (incoming.length === 0) return result

  const existing = await db().entry.findMany({
    where: { userId, source, externalId: { in: incoming.map((e) => e.externalId) } },
  })
  const byExternalId = new Map(existing.map((e) => [e.externalId, e]))
  const created: Prisma.EntryCreateManyInput[] = []

  for (const item of incoming) {
    const current = byExternalId.get(item.externalId)
    const currentMetrics = (current?.metrics ?? {}) as Record<string, unknown>
    // La source l'emporte sur ses mesures ; ce que l'utilisateur a corrigé ou
    // ajouté (nom, intensité, énergie, notes) est conservé.
    const parsed = METRICS_SCHEMAS[item.domain].safeParse({
      ...item.defaults,
      ...currentMetrics,
      ...item.metrics,
    })
    if (!parsed.success) {
      // Une valeur aberrante ne doit pas bloquer le reste de la synchro.
      console.warn(`[integrations] ${source} ${item.externalId} ignorée : ${parsed.error.issues[0]?.message}`)
      continue
    }
    const metrics = parsed.data as Prisma.InputJsonValue

    if (!current) {
      created.push({
        userId,
        source,
        externalId: item.externalId,
        domain: item.domain,
        date: new Date(item.date),
        metrics,
      })
    } else if (Object.entries(item.metrics).some(([key, value]) => currentMetrics[key] !== value)) {
      await db().entry.update({ where: { id: current.id }, data: { metrics } })
      result.updated += 1
    }
  }
  // Une seule requête : un export peut contenir des années de données.
  if (created.length > 0) {
    result.created = (await db().entry.createMany({ data: created, skipDuplicates: true })).count
  }
  return result
}

async function syncIntegration(integration: Integration): Promise<SyncResult> {
  const { id, userId, provider } = integration
  try {
    if (!isPullProvider(provider)) {
      throw appError(`Connecteur inconnu : ${provider}`, 409)
    }
    const now = new Date()
    const output = await CONNECTORS[provider].sync({
      credentials: await decryptJson(integration.encryptedCredentials, credentialsContext(userId, provider)),
      since: windowStart(integration.lastSyncedAt, now),
      now,
      state: integration.state,
      saveCredentials: async (credentials) => {
        const encryptedCredentials = await encryptJson(credentials, credentialsContext(userId, provider))
        await db().integration.update({ where: { id }, data: { encryptedCredentials } })
      },
    })
    const result = await saveEntries(userId, provider, output.entries)
    // Curseur enregistré après les entrées : une coupure entre les deux fait
    // rejouer la synchro, ce qui est sans effet, plutôt que perdre des données.
    await db().integration.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        lastError: null,
        lastSyncedAt: now,
        ...(output.state !== undefined && { state: output.state as Prisma.InputJsonValue }),
      },
    })
    return result
  } catch (err) {
    await db().integration.update({
      where: { id },
      data: { status: 'ERROR', lastError: publicMessage(err) },
    })
    throw err
  }
}

export const integrationsService = {
  async list(userId: string) {
    return db().integration.findMany({
      where: {
        userId,
        provider: { notIn: [...PORTFOLIO_PROVIDERS, NOTES_PROVIDER, INVESTMENTS_PROVIDER, CHORES_PROVIDER, PUSH_PROVIDER] },
        NOT: { provider: { startsWith: AGENT_PROVIDER_PREFIX } },
      },
      select: PUBLIC_FIELDS,
      orderBy: { createdAt: 'asc' },
    })
  },

  // Connecte une source qui envoie ses données. Le jeton n'est rendu qu'ici :
  // seule son empreinte est stockée, et en recréer un invalide le précédent.
  async connectPush(userId: string, provider: PushProvider) {
    const secret = randomBytes(32).toString('base64url')
    const data = {
      accountLabel: PUSH_CONNECTORS[provider].accountLabel,
      encryptedCredentials: hashToken(secret),
      status: 'ACTIVE' as const,
      lastError: null,
    }
    const { id, ...integration } = await db().integration.upsert({
      where: { userId_provider: { userId, provider } },
      create: { userId, provider, ...data },
      update: data,
      select: { id: true, ...PUBLIC_FIELDS },
    })
    return { ...integration, token: `${id}.${secret}` }
  },

  // null : jeton refusé, sans dire si la connexion existe.
  async ingest(provider: PushProvider, token: string, payload: unknown): Promise<SyncResult | null> {
    const [id, secret] = token.split('.')
    if (!id || !secret) return null
    const integration = await db().integration.findFirst({ where: { id, provider } })
    if (!integration || !sameHash(integration.encryptedCredentials, hashToken(secret))) return null

    const { userId } = integration
    try {
      const connector = PUSH_CONNECTORS[provider]
      const now = new Date()
      const state = connector.mergeState?.(integration.state, payload, now)
      const result = await saveEntries(userId, provider, connector.parse(payload))
      await db().integration.update({
        where: { id },
        data: {
          status: 'ACTIVE',
          lastError: null,
          lastSyncedAt: now,
          ...(state !== undefined && { state: state as Prisma.InputJsonValue }),
        },
      })
      return result
    } catch (err) {
      await db().integration.update({ where: { id }, data: { status: 'ERROR', lastError: publicMessage(err) } })
      throw err
    }
  },

  // Enregistre un lot lu dans un export. La ligne `integrations` ne sert qu'à
  // dater le dernier import : il n'y a aucun identifiant à garder.
  async importFile(userId: string, provider: FileProvider, payload: unknown): Promise<SyncResult> {
    const importer = FILE_IMPORTERS[provider]
    // Validée avant toute écriture.
    const library = importer.parseLibrary?.(payload)
    const result = await saveEntries(userId, provider, importer.parse(payload))
    const data = {
      status: 'ACTIVE' as const,
      lastError: null,
      lastSyncedAt: new Date(),
      ...(library !== undefined && { state: library as Prisma.InputJsonValue }),
    }
    await db().integration.upsert({
      where: { userId_provider: { userId, provider } },
      create: { userId, provider, accountLabel: importer.accountLabel, encryptedCredentials: '', ...data },
      update: data,
    })
    return result
  },

  // Première étape des sources OAuth : l'accès se valide ensuite sur leur site.
  async authorize(provider: PullProvider, credentials: Record<string, string>): Promise<DeviceAuthorization> {
    const authorization = await CONNECTORS[provider].authorize(credentials)
    if (!authorization) throw appError('Cette application se connecte directement avec sa clé', 409)
    return authorization
  },

  // Films et séries du dernier import TV Time, null si rien n'est importé.
  async watchLibrary(userId: string): Promise<unknown> {
    const provider: FileProvider = 'tv_time'
    const integration = await db().integration.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { state: true },
    })
    return integration?.state ?? null
  },

  // null : extension Chrome pas encore connectée, ou aucun envoi reçu.
  async bookmarks(userId: string): Promise<VisitedBookmark[] | null> {
    const provider: PushProvider = 'chrome_bookmarks'
    const integration = await db().integration.findUnique({
      where: { userId_provider: { userId, provider } },
      select: { state: true },
    })
    return integration?.state ? visitedBookmarks(integration.state, new Date()) : null
  },

  // Limité aux favoris enregistrés : le Worker ne va pas lire une adresse
  // quelconque pour le compte du navigateur.
  async bookmarkPreview(userId: string, url: string): Promise<SitePreview | null> {
    const provider: PushProvider = 'chrome_bookmarks'
    const known = await db().integration.count({
      where: { userId, provider, state: { path: ['bookmarks'], array_contains: [{ url }] } },
    })
    if (known === 0) throw appError('Favori inconnu', 404)
    return fetchSitePreview(url)
  },

  // Connecte, ou remplace la clé d'une application déjà connectée. Rien n'est
  // enregistré tant que la source n'a pas accepté les identifiants.
  async connect(userId: string, provider: PullProvider, credentials: Record<string, string>) {
    const connector = CONNECTORS[provider]
    const parsed = connector.parseCredentials(credentials)
    if (!parsed.success) {
      const err = appError('Validation error', 422)
      err.details = {
        credentials: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      }
      throw err
    }

    const accepted = await connector.exchange(parsed.data)
    const encryptedCredentials = await encryptJson(accepted, credentialsContext(userId, provider))
    const accountLabel = await connector.verify(accepted)
    const data = { accountLabel, encryptedCredentials, status: 'ACTIVE' as const, lastError: null }
    return db().integration.upsert({
      where: { userId_provider: { userId, provider } },
      create: { userId, provider, ...data },
      // Peut être un autre compte : tout l'historique récent est relu.
      update: { ...data, lastSyncedAt: null },
      select: PUBLIC_FIELDS,
    })
  },

  async sync(userId: string, provider: PullProvider): Promise<SyncResult | null> {
    const integration = await db().integration.findUnique({
      where: { userId_provider: { userId, provider } },
    })
    return integration ? syncIntegration(integration) : null
  },

  // Agendas relus en direct : rien n'est stocké.
  async agenda(userId: string): Promise<Agenda> {
    const provider: PullProvider = 'google_calendar'
    const integration = await db().integration.findUnique({
      where: { userId_provider: { userId, provider } },
    })
    if (!integration) return { connected: false, calendars: [] }
    const credentials = await decryptJson(integration.encryptedCredentials, credentialsContext(userId, provider))
    return { connected: true, calendars: await downloadCalendars(credentials) }
  },

  // Relue en direct, comme les agendas. null : Notion pas encore connecté.
  async todoList(userId: string): Promise<TodoList | null> {
    const provider: PullProvider = 'notion'
    const integration = await db().integration.findUnique({
      where: { userId_provider: { userId, provider } },
    })
    if (!integration) return null
    const credentials = await decryptJson(integration.encryptedCredentials, credentialsContext(userId, provider))
    const { page } = credentials as { page: string }
    return { url: `https://www.notion.so/${pageIdOf(page)}`, items: await readTodo(credentials) }
  },

  // Efface la clé et le curseur ; les entrées déjà importées restent. Un
  // import de fichier, lui, s'annule en entier : le fichier permet de le refaire.
  async remove(userId: string, provider: Provider): Promise<boolean> {
    if (isFileProvider(provider)) await db().entry.deleteMany({ where: { userId, source: provider } })
    const { count } = await db().integration.deleteMany({ where: { userId, provider } })
    return count > 0
  },

  // Cron : une source en panne n'empêche pas les suivantes, et une connexion en
  // erreur est retentée au passage suivant.
  async syncAll(slot: SyncSlot): Promise<void> {
    for (const integration of await db().integration.findMany()) {
      if (!isPullProvider(integration.provider) || syncSlot(integration.provider) !== slot) continue
      try {
        const { created, updated } = await syncIntegration(integration)
        console.log(`[integrations] ${integration.provider} : ${created} créée(s), ${updated} mise(s) à jour`)
      } catch (err) {
        console.error(`[integrations] ${integration.provider} : ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  },
}
