// backend/src/services/transactions.service.ts
import { db } from '../lib/prisma'
import type { TransactionQuery } from '../types/transaction'

// Même barrière d'isolation applicative que entries.service.ts : toute
// requête est scopée par userId (RLS non fiable, cf. dette technique
// documentée dans project_omni_eye).
export const transactionsService = {
  async list(userId: string, query: TransactionQuery) {
    const where = {
      userId,
      ...(query.account && { account: query.account }),
      ...((query.from ?? query.to)
        ? {
            date: {
              ...(query.from && { gte: new Date(query.from) }),
              ...(query.to && { lte: new Date(query.to) }),
            },
          }
        : {}),
    }

    const [data, total] = await Promise.all([
      db().transaction.findMany({
        where,
        orderBy: { date: 'desc' },
        take: query.limit,
        skip: query.offset,
      }),
      db().transaction.count({ where }),
    ])

    return { data, total }
  },
}
