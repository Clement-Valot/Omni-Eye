// backend/src/types/transaction.ts
import { z } from 'zod'

export const TransactionQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  account: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export const BudgetQuerySchema = z.object({
  mois: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
})

// null : l'opération redevient « à classer ».
export const AssignCategorySchema = z.object({ category: z.string().trim().min(1).max(40).nullable() }).strict()

export type BudgetQuery = z.infer<typeof BudgetQuerySchema>
export type AssignCategoryDto = z.infer<typeof AssignCategorySchema>
export type TransactionQuery = z.infer<typeof TransactionQuerySchema>
