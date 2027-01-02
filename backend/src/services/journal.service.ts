// backend/src/services/journal.service.ts
//
// Réalisations des routines et commentaires sur les tâches, une ligne chacun.
import { randomUUID } from 'node:crypto'
import type { CreateJournalDto, UpdateJournalDto } from '../types/journal'
import { keyedState } from './keyedState'

export const JOURNAL_PROVIDER = 'task_journal'
const store = keyedState<CreateJournalDto>(JOURNAL_PROVIDER, 'Journal des tâches')

export const journalService = {
  // Le plus récent d'abord.
  async list(userId: string): Promise<(CreateJournalDto & { id: string })[]> {
    return Object.entries(await store.read(userId))
      .map(([id, entry]) => ({ id, ...entry }))
      .sort((a, b) => b.date.localeCompare(a.date))
  },

  async create(userId: string, entry: CreateJournalDto): Promise<string> {
    const id = randomUUID()
    await store.merge(userId, { [id]: entry })
    return id
  },
  update: (userId: string, id: string, entry: UpdateJournalDto): Promise<boolean> => store.patch(userId, id, entry),
  remove: (userId: string, id: string): Promise<void> => store.remove(userId, id),

  // Tâche ou case supprimée : ses lignes n'ont plus de sens.
  async removeTargets(userId: string, targets: string[]): Promise<void> {
    const ids = Object.entries(await store.read(userId)).flatMap(([id, { cible }]) => (targets.includes(cible) ? [id] : []))
    if (ids.length > 0) await store.remove(userId, ...ids)
  },
}
