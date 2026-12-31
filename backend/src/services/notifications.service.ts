// backend/src/services/notifications.service.ts
//
// Appareils abonnés aux notifications, rangés dans `integrations.state` par
// empreinte d'adresse. La clé VAPID est créée au premier usage et chiffrée
// comme les identifiants des applications : aucun secret de plus à poser.
import { createHash } from 'node:crypto'
import { decryptJson, encryptJson } from '../lib/crypto'
import { env } from '../lib/env'
import { db } from '../lib/prisma'
import { keyedState } from './keyedState'
import { createVapidKeys, sendPush, type PushSubscription, type VapidKeys } from '../lib/webPush'

export const PUSH_PROVIDER = 'web_push'
export const READS_PROVIDER = 'notification_reads'
const reads = keyedState<{ luLe: string }>(READS_PROVIDER, 'Notifications lues')

export interface PushMessage {
  title: string
  body: string
  url: string // page ouverte au clic
  badge?: number // chiffre sur l'icône de l'app
  tag: string // remplace la notification précédente du même type
}

const context = (userId: string): string => `${userId}:${PUSH_PROVIDER}`
const idOf = (endpoint: string): string => createHash('sha256').update(endpoint).digest('hex').slice(0, 32)

async function load(userId: string) {
  const row = await db().integration.findUnique({ where: { userId_provider: { userId, provider: PUSH_PROVIDER } } })
  return row && { row, subscriptions: (row.state as unknown as Record<string, PushSubscription> | null) ?? {} }
}

async function loadOrCreate(userId: string) {
  const existing = await load(userId)
  if (existing) return existing
  const keys = await createVapidKeys()
  await db().integration.createMany({
    data: [
      {
        userId,
        provider: PUSH_PROVIDER,
        accountLabel: 'Notifications',
        encryptedCredentials: await encryptJson(keys, context(userId)),
        state: {},
      },
    ],
    skipDuplicates: true, // deux premiers appels simultanés : une seule clé gagne
  })
  return (await load(userId))!
}

const keysOf = async (userId: string, encrypted: string): Promise<VapidKeys> =>
  (await decryptJson(encrypted, context(userId))) as VapidKeys

export const notificationsService = {
  // Informations déjà lues, communes à tous les appareils. La liste elle-même
  // est calculée par la page (frontend/src/utils/notifications.ts).
  async readIds(userId: string): Promise<string[]> {
    return Object.keys(await reads.read(userId))
  },

  markRead(userId: string, ids: string[]): Promise<void> {
    const luLe = new Date().toISOString()
    return reads.merge(userId, Object.fromEntries(ids.map((id) => [id, { luLe }])))
  },

  async settings(userId: string): Promise<{ publicKey: string; endpoints: string[] }> {
    const { row, subscriptions } = await loadOrCreate(userId)
    const { publicKey } = await keysOf(userId, row.encryptedCredentials)
    return { publicKey, endpoints: Object.values(subscriptions).map(({ endpoint }) => endpoint) }
  },

  async subscribe(userId: string, subscription: PushSubscription): Promise<void> {
    await loadOrCreate(userId)
    await db().$executeRaw`
      UPDATE integrations SET state = state || ${JSON.stringify({ [idOf(subscription.endpoint)]: subscription })}::jsonb
      WHERE user_id = ${userId} AND provider = ${PUSH_PROVIDER}`
  },

  async unsubscribe(userId: string, endpoint: string): Promise<void> {
    await db().$executeRaw`
      UPDATE integrations SET state = state - ${idOf(endpoint)}::text
      WHERE user_id = ${userId} AND provider = ${PUSH_PROVIDER}`
  },

  // Nombre d'appareils joints. `endpoint` : un seul appareil.
  async send(userId: string, message: PushMessage, endpoint?: string): Promise<number> {
    const stored = await load(userId)
    const targets = Object.values(stored?.subscriptions ?? {}).filter((target) => !endpoint || target.endpoint === endpoint)
    if (!stored || targets.length === 0) return 0
    const keys = await keysOf(userId, stored.row.encryptedCredentials)
    let sent = 0
    for (const target of targets) {
      const result = await sendPush(target, message, keys, env.APP_URL)
      if (result === 'sent') sent += 1
      if (result === 'gone') await notificationsService.unsubscribe(userId, target.endpoint)
    }
    return sent
  },
}
