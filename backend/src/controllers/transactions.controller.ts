// backend/src/controllers/transactions.controller.ts
import { Request, Response, NextFunction } from 'express'
import { AuthenticatedRequest } from '../types/express'
import { transactionsService } from '../services/transactions.service'
import type { TransactionQuery } from '../types/transaction'

export async function listTransactions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as TransactionQuery
    const { data, total } = await transactionsService.list(user.id, query)
    res.json({ data, total })
  } catch (err) {
    next(err)
  }
}
