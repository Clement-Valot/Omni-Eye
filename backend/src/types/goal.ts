// backend/src/types/goal.ts
import { z } from 'zod'
import { DomainSchema } from './entry'

// Un objectif est soit quantitatif (targetValue + currentValue, ex. « courir
// 100 km »), soit binaire (pas de targetValue, ex. « finir le livre X ») :
// dans ce cas seul isCompleted fait foi. La progression est saisie à la main
// pour le MVP — pas de calcul automatique depuis les entrées (cf. ADR 003).
const GoalFieldsSchema = z.object({
  domain: DomainSchema,
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).nullable().optional(),
  targetValue: z.number().finite().positive().nullable().optional(),
  currentValue: z.number().finite().min(0).nullable().optional(),
  unit: z.string().trim().max(20).nullable().optional(),
  deadline: z.string().date().nullable().optional(), // "YYYY-MM-DD"
})

export const CreateGoalSchema = GoalFieldsSchema

export const UpdateGoalSchema = GoalFieldsSchema.partial()
  .extend({ isCompleted: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, { message: 'Empty update' })

export const GoalQuerySchema = z.object({
  domain: DomainSchema.optional(),
  status: z.enum(['active', 'completed', 'all']).default('all'),
})

export type CreateGoalDto = z.infer<typeof CreateGoalSchema>
export type UpdateGoalDto = z.infer<typeof UpdateGoalSchema>
export type GoalQuery = z.infer<typeof GoalQuerySchema>
