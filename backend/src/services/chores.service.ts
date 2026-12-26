// backend/src/services/chores.service.ts
//
// Tâches ménagères de l'utilisateur. Même dette que les placements : rangées
// dans `integrations.state`, par identifiant de tâche.
import { randomUUID } from 'node:crypto'
import { dueMark, isDue, orderChores, reminderText, type Chore, type StoredChore } from '../lib/chores'
import { db } from '../lib/prisma'
import type { SaveChoreDto } from '../types/chore'
import { notificationsService } from './notifications.service'

export const CHORES_PROVIDER = 'chores'

const stateOf = (state: unknown): Record<string, StoredChore> => (state as Record<string, StoredChore> | null | undefined) ?? {}

// Fusion faite par la base : deux tâches cochées en même temps ne s'effacent
// pas. Nombre de lignes touchées : 0 si la tâche a été supprimée entre-temps.
function patch(userId: string, id: string, changes: Partial<StoredChore>): Promise<number> {
  return db().$executeRaw`
    UPDATE integrations
    SET state = jsonb_set(state, ARRAY[${id}::text], (state -> ${id}::text) || ${JSON.stringify(changes)}::jsonb)
    WHERE user_id = ${userId} AND provider = ${CHORES_PROVIDER} AND state -> ${id}::text IS NOT NULL`
}

export const choresService = {
  async list(userId: string, today: string): Promise<Chore[]> {
    const row = await db().integration.findUnique({
      where: { userId_provider: { userId, provider: CHORES_PROVIDER } },
      select: { state: true },
    })
    return orderChores(stateOf(row?.state), today)
  },

  async create(userId: string, chore: SaveChoreDto): Promise<void> {
    await db().integration.createMany({
      data: [{ userId, provider: CHORES_PROVIDER, accountLabel: 'Tâches ménagères', encryptedCredentials: '', state: {} }],
      skipDuplicates: true, // deux premiers ajouts simultanés
    })
    await db().$executeRaw`
      UPDATE integrations SET state = state || ${JSON.stringify({ [randomUUID()]: chore })}::jsonb
      WHERE user_id = ${userId} AND provider = ${CHORES_PROVIDER}`
  },

  async update(userId: string, id: string, chore: SaveChoreDto): Promise<boolean> {
    return (await patch(userId, id, chore)) > 0
  },

  async complete(userId: string, id: string, today: string): Promise<boolean> {
    return (await patch(userId, id, { derniere: today })) > 0
  },

  async remove(userId: string, id: string): Promise<void> {
    await db().$executeRaw`
      UPDATE integrations SET state = state - ${id}::text
      WHERE user_id = ${userId} AND provider = ${CHORES_PROVIDER}`
  },

  // Cron du matin : une notification qui regroupe les tâches devenues dues
  // depuis la précédente. Sans appareil joint, elle est retentée le lendemain.
  async remind(today: string): Promise<void> {
    for (const { userId, state } of await db().integration.findMany({ where: { provider: CHORES_PROVIDER } })) {
      const due = Object.entries(stateOf(state)).filter(([, chore]) => isDue(chore, today) && chore.rappel !== dueMark(chore))
      if (due.length === 0) continue
      const sent = await notificationsService.send(userId, {
        ...reminderText(due.map(([, { nom }]) => nom)),
        url: '/apartment',
        tag: 'chores',
      })
      if (sent === 0) continue
      for (const [id, chore] of due) await patch(userId, id, { rappel: dueMark(chore) })
    }
  },
}
