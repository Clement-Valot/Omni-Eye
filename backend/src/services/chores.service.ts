// backend/src/services/chores.service.ts
import { dueMark, isDue, orderChores, reminderText, type Chore, type StoredChore } from '../lib/chores'
import { db } from '../lib/prisma'
import type { SaveChoreDto } from '../types/chore'
import { journalService } from './journal.service'
import { keyedState } from './keyedState'
import { notificationsService } from './notifications.service'

export const CHORES_PROVIDER = 'chores'
const store = keyedState<StoredChore>(CHORES_PROVIDER, 'Tâches ménagères')

export const choresService = {
  async list(userId: string, today: string): Promise<Chore[]> {
    return orderChores(await store.read(userId), today)
  },

  create: (userId: string, chore: SaveChoreDto): Promise<void> => store.add(userId, chore),
  update: (userId: string, id: string, chore: SaveChoreDto): Promise<boolean> => store.patch(userId, id, chore),
  complete: (userId: string, id: string, today: string): Promise<boolean> => store.patch(userId, id, { derniere: today }),
  async remove(userId: string, id: string): Promise<void> {
    await store.remove(userId, id)
    await journalService.removeTargets(userId, [`menage|${id}`])
  },

  // Cron du matin : une notification qui regroupe les tâches devenues dues
  // depuis la précédente. Sans appareil joint, elle est retentée le lendemain.
  async remind(today: string): Promise<void> {
    for (const { userId } of await db().integration.findMany({ where: { provider: CHORES_PROVIDER }, select: { userId: true } })) {
      const due = Object.entries(await store.read(userId)).filter(([, chore]) => isDue(chore, today))
      const fresh = due.filter(([, chore]) => chore.rappel !== dueMark(chore))
      if (fresh.length === 0) continue
      const sent = await notificationsService.send(userId, {
        ...reminderText(fresh.map(([, { nom }]) => nom)),
        url: '/apartment',
        tag: 'chores',
        badge: due.length,
      })
      if (sent === 0) continue
      for (const [id, chore] of fresh) await store.patch(userId, id, { rappel: dueMark(chore) })
    }
  },
}
