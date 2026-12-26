import { z } from 'zod'
import { CHORE_UNITS } from '../lib/chores'

export const SaveChoreSchema = z
  .object({
    nom: z.string().trim().min(1).max(120),
    nombre: z.number().int().min(1).max(365),
    unite: z.enum(CHORE_UNITS),
    derniere: z.string().date().refine((date) => date >= '2000-01-01', 'Date trop ancienne').nullable(),
  })
  .strict()

export const ChoreParamsSchema = z.object({ id: z.string().uuid() })

export type SaveChoreDto = z.infer<typeof SaveChoreSchema>
