// backend/src/types/entry.ts
import { z } from 'zod'
import { METRICS_SCHEMAS } from './metrics'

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

// Les metrics sont validées selon le domaine (types/metrics.ts) et remplacées
// par leur version normalisée (chaînes trimées). Les messages sont préfixés
// par le chemin du champ, car validate() n'expose que le premier niveau.
const EntryBaseSchema = z.object({
  domain: DomainSchema,
  date: z.string().date(), // ISO 8601 date string "YYYY-MM-DD"
  metrics: z.record(z.unknown()),
  notes: z.string().max(2000).optional(),
})

export const CreateEntrySchema = EntryBaseSchema.transform((entry, ctx) => {
  const result = METRICS_SCHEMAS[entry.domain].safeParse(entry.metrics)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path.join('.')
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['metrics', ...issue.path],
        message: field ? `${field}: ${issue.message}` : issue.message,
      })
    }
    return z.NEVER
  }
  return { ...entry, metrics: result.data }
})

// PATCH : le domaine n'est pas modifiable et n'est pas envoyé — les metrics
// sont validées dans le service, contre le domaine de l'entrée existante.
// `notes: null` efface la note (absent = inchangé).
export const UpdateEntrySchema = EntryBaseSchema.partial()
  .omit({ domain: true })
  .extend({ notes: z.string().max(2000).nullable().optional() })

export const EntryQuerySchema = z.object({
  domain: DomainSchema.optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  // Écarte d'une liste les sources automatiques qui la rempliraient à elles
  // seules, séparées par des virgules.
  excludeSource: z
    .string()
    .max(200)
    .transform((value) => value.split(','))
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
})

export type CreateEntryDto = z.infer<typeof CreateEntrySchema>
export type UpdateEntryDto = z.infer<typeof UpdateEntrySchema>
export type EntryQuery = z.infer<typeof EntryQuerySchema>
