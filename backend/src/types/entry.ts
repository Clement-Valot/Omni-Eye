// backend/src/types/entry.ts
import { z } from 'zod'

export const DomainSchema = z.enum([
  'SPORT',
  'HEALTH',
  'NUTRITION',
  'PERSONAL_DEVELOPMENT',
  'READING',
  'LEISURE',
  'FINANCE',
  'APARTMENT',
])

export type Domain = z.infer<typeof DomainSchema>

// Schéma de base pour une entrée. Les metrics sont validées par domaine
// dans les controllers spécifiques (ouvert/fermé : base commune + extension).
export const CreateEntrySchema = z.object({
  domain: DomainSchema,
  date: z.string().date(), // ISO 8601 date string "YYYY-MM-DD"
  metrics: z.record(z.unknown()).refine((v) => Object.keys(v).length > 0, {
    message: 'metrics cannot be empty',
  }),
  notes: z.string().max(2000).optional(),
})

export const UpdateEntrySchema = CreateEntrySchema.partial().omit({ domain: true })

export const EntryQuerySchema = z.object({
  domain: DomainSchema.optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
})

export type CreateEntryDto = z.infer<typeof CreateEntrySchema>
export type UpdateEntryDto = z.infer<typeof UpdateEntrySchema>
export type EntryQuery = z.infer<typeof EntryQuerySchema>
