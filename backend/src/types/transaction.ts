// backend/src/types/transaction.ts
import { z } from 'zod'

export const TransactionQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  account: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export type TransactionQuery = z.infer<typeof TransactionQuerySchema>
