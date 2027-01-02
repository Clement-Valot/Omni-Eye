// backend/src/services/domainTasks.service.ts
//
// Actions créées depuis la grille Harada pour un domaine. Les domaines qui ont
// déjà leurs listes (ménage, travaux…) les gardent : celles-ci s'y ajoutent.
import { randomUUID } from 'node:crypto'
import { toDomainTask, type DomainTask, type StoredTask } from '../lib/domainTasks'
import type { SaveDomainTaskDto } from '../types/domainTask'
import { journalService } from './journal.service'
import { keyedState } from './keyedState'

export const DOMAIN_TASKS_PROVIDER = 'domain_tasks'

const store = keyedState<StoredTask>(DOMAIN_TASKS_PROVIDER, 'Actions par domaine')

export const domainTasksService = {
  // À faire d'abord, la plus en retard en tête.
  async list(userId: string, today: string): Promise<DomainTask[]> {
    return Object.entries(await store.read(userId))
      .map(([id, task]) => toDomainTask(id, task, today))
      .sort((a, b) => Number(b.aFaire) - Number(a.aFaire) || (a.prochaine ?? '').localeCompare(b.prochaine ?? '') || a.nom.localeCompare(b.nom, 'fr'))
  },

  async create(userId: string, task: SaveDomainTaskDto): Promise<string> {
    const id = randomUUID()
    await store.merge(userId, { [id]: { ...task, derniere: null } })
    return id
  },
  update: (userId: string, id: string, task: SaveDomainTaskDto): Promise<boolean> => store.patch(userId, id, task),
  setDone: (userId: string, id: string, derniere: string | null): Promise<boolean> => store.patch(userId, id, { derniere }),
  async remove(userId: string, id: string): Promise<void> {
    await store.remove(userId, id)
    await journalService.removeTargets(userId, [`action|${id}`])
  },
}
