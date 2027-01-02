// backend/src/lib/domainTasks.ts
import type { SaveDomainTaskDto } from '../types/domainTask'
import { nextDue } from './chores'

export interface StoredTask extends SaveDomainTaskDto {
  derniere: string | null // dernière réalisation ; pour une action unique, le jour où elle est faite
}

export interface DomainTask extends StoredTask {
  id: string
  prochaine: string | null
  aFaire: boolean
}

export function toDomainTask(id: string, task: StoredTask, today: string): DomainTask {
  const prochaine = task.frequence && nextDue({ ...task.frequence, derniere: task.derniere })
  return { id, ...task, prochaine, aFaire: task.derniere === null || (prochaine !== null && prochaine <= today) }
}
