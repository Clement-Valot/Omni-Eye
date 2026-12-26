// backend/src/types/transaction.ts
import { z } from 'zod'

export const TransactionQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  account: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

// Mois « 2026-12 », trimestre « 2026-T4 » ou année « 2026 ».
const PeriodSchema = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2])|-T[1-4])?$/)

export const BudgetQuerySchema = z.object({ periode: PeriodSchema.optional() })
export const BudgetOperationsQuerySchema = z.object({ periode: PeriodSchema })

export const SpendingQuerySchema = z.object({ from: z.string().date(), to: z.string().date() })

// null : l'opération redevient « à classer ».
export const AssignCategorySchema = z.object({ category: z.string().trim().min(1).max(40).nullable() }).strict()

// null : efface le commentaire.
export const SaveNoteSchema = z.object({ note: z.string().trim().min(1).max(500).nullable() }).strict()

export type SaveNoteDto = z.infer<typeof SaveNoteSchema>
export type BudgetOperationsQuery = z.infer<typeof BudgetOperationsQuerySchema>
export type SpendingQuery = z.infer<typeof SpendingQuerySchema>
export type BudgetQuery = z.infer<typeof BudgetQuerySchema>
export type AssignCategoryDto = z.infer<typeof AssignCategorySchema>
export type TransactionQuery = z.infer<typeof TransactionQuerySchema>
