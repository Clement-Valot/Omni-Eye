import { z } from 'zod'
import { INVESTMENT_IDS } from '../lib/investments'

const Amount = z.number().nonnegative().finite().max(100_000_000)
const StatementDate = z.string().date().refine((date) => date >= '2000-01-01', 'Date trop ancienne')

const StatementSchema = z
  .object({
    valeur: Amount,
    verse: Amount.optional(), // total versé depuis l'ouverture
    revenus: Amount.optional(), // reçus depuis le relevé précédent, hors réinvestissement
  })
  .strict()

export const SaveStatementsSchema = z
  .object({
    date: StatementDate,
    releves: z
      .object({ scpi: StatementSchema.optional(), per: StatementSchema.optional(), assurance_vie: StatementSchema.optional() })
      .strict()
      .refine((releves) => Object.values(releves).some(Boolean), 'Aucune valeur saisie'),
  })
  .strict()

export const StatementParamsSchema = z.object({ id: z.enum(INVESTMENT_IDS), date: StatementDate })

export type SaveStatementsDto = z.infer<typeof SaveStatementsSchema>
export type StatementParams = z.infer<typeof StatementParamsSchema>
