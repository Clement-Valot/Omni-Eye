// backend/src/services/integrations.service.ts
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Prisma, type Integration } from '../generated/prisma/client'
import {
  CONNECTORS,
  isProvider,
  isPushProvider,
  PUSH_CONNECTORS,
  syncSlot,
  type Provider,
  type PullProvider,
  type PushProvider,
  type SyncSlot,
} from '../integrations/registry'
import { eventsFromState, type CalendarEvent } from '../integrations/googleCalendar'
import type { ExternalEntry } from '../integrations/types'
import { decryptJson, encryptJson } from '../lib/crypto'
import { appError } from '../lib/errors'
import { db } from '../lib/prisma'
import type { AppError } from '../middleware/errorHandler'
import { METRICS_SCHEMAS } from '../types/metrics'

const DAY_MS = 86_400_000
// Première synchro : un mois d'historique (31 jours au plus par appel Garmin).
const INITIAL_WINDOW_DAYS = 30
// Ensuite, une semaine est relue : montre synchronisée en retard, commits
// poussés après coup, cron manqué.
const OVERLAP_DAYS = 7
// Un rendez-vous ajouté dans la journée doit apparaître sans attendre le cron.
const CALENDAR_MAX_AGE_MS = 30 * 60_000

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
  events: CalendarEvent[]
  error: string | null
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
      await db().entry.create({
        data: {
          userId,
          source,
          externalId: item.externalId,
          domain: item.domain,
          date: new Date(item.date),
          metrics,
        },
      })
      result.created += 1
    } else if (Object.entries(item.metrics).some(([key, value]) => currentMetrics[key] !== value)) {
      await db().entry.update({ where: { id: current.id }, data: { metrics } })
      result.updated += 1
    }
  }
  return result
}

async function syncIntegration(integration: Integration): Promise<SyncResult> {
  const { id, userId, provider } = integration
  try {
    if (!isProvider(provider) || isPushProvider(provider)) {
      throw appError(`Connecteur inconnu : ${provider}`, 409)
    }
    const now = new Date()
    const output = await CONNECTORS[provider].sync({
      credentials: await decryptJson(integration.encryptedCredentials, credentialsContext(userId, provider)),
      since: windowStart(integration.lastSyncedAt, now),
      now,
      state: integration.state,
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
      where: { userId },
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
      const result = await saveEntries(userId, provider, PUSH_CONNECTORS[provider].parse(payload))
      await db().integration.update({
        where: { id },
        data: { status: 'ACTIVE', lastError: null, lastSyncedAt: new Date() },
      })
      return result
    } catch (err) {
      await db().integration.update({ where: { id }, data: { status: 'ERROR', lastError: publicMessage(err) } })
      throw err
    }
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

    const encryptedCredentials = await encryptJson(parsed.data, credentialsContext(userId, provider))
    const accountLabel = await connector.verify(parsed.data)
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

  // Prochains rendez-vous, relus si la dernière lecture date. Une panne de
  // Google laisse voir les derniers connus.
  async agenda(userId: string): Promise<Agenda> {
    const where = { userId_provider: { userId, provider: 'google_calendar' } }
    let integration = await db().integration.findUnique({ where })
    if (!integration) return { connected: false, events: [], error: null }

    let error: string | null = null
    if (Date.now() - (integration.lastSyncedAt?.getTime() ?? 0) > CALENDAR_MAX_AGE_MS) {
      try {
        await syncIntegration(integration)
        integration = await db().integration.findUnique({ where })
      } catch (err) {
        console.error(`[integrations] google_calendar : ${err instanceof Error ? err.message : String(err)}`)
        error = publicMessage(err)
      }
    }
    return { connected: true, events: eventsFromState(integration?.state), error }
  },

  // Efface la clé et le curseur ; les entrées déjà importées restent.
  async remove(userId: string, provider: Provider): Promise<boolean> {
    const { count } = await db().integration.deleteMany({ where: { userId, provider } })
    return count > 0
  },

  // Cron : une source en panne n'empêche pas les suivantes, et une connexion en
  // erreur est retentée chaque jour.
  async syncAll(slot: SyncSlot): Promise<void> {
    for (const integration of await db().integration.findMany()) {
      if (isPushProvider(integration.provider) || syncSlot(integration.provider) !== slot) continue
      try {
        const { created, updated } = await syncIntegration(integration)
        console.log(`[integrations] ${integration.provider} : ${created} créée(s), ${updated} mise(s) à jour`)
      } catch (err) {
        console.error(`[integrations] ${integration.provider} : ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  },
}
