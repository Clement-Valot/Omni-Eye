import { z } from 'zod'
import { CHORE_UNITS } from '../lib/chores'

export const TASK_DOMAINS = ['SPORT', 'HEALTH', 'NUTRITION', 'PERSONAL_DEVELOPMENT', 'LEISURE', 'FINANCE', 'APARTMENT', 'BUSINESS'] as const

const PastDate = z.string().date().refine((date) => date >= '2000-01-01', 'Date trop ancienne')

export const SaveDomainTaskSchema = z
  .object({
    nom: z.string().trim().min(1).max(200),
    domaine: z.enum(TASK_DOMAINS),
    // null : action unique.
    frequence: z.object({ nombre: z.number().int().min(1).max(365), unite: z.enum(CHORE_UNITS).exclude(['besoin']) }).strict().nullable(),
  })
  .strict()

// null : annule la coche.
export const TaskDoneSchema = z.object({ derniere: PastDate.nullable() }).strict()
export const DomainTaskParamsSchema = z.object({ id: z.string().uuid() })

export type SaveDomainTaskDto = z.infer<typeof SaveDomainTaskSchema>
export type TaskDoneDto = z.infer<typeof TaskDoneSchema>
