// backend/src/controllers/stats.controller.ts
import type { NextFunction, Request, Response } from 'express'
import type { AuthenticatedRequest } from '../types/express'
import { statsService } from '../services/stats.service'
import type { BalancesQuery, StreakQuery, TrendsQuery } from '../types/stats'

export async function getStreak(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { today } = req.query as unknown as StreakQuery
    res.json({ data: await statsService.streak(user.id, today) })
  } catch (err) {
    next(err)
  }
}

export async function getTrends(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as TrendsQuery
    res.json({ data: await statsService.trends(user.id, query) })
  } catch (err) {
    next(err)
  }
}

export async function getBalances(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as BalancesQuery
    res.json({ data: await statsService.balances(user.id, query) })
  } catch (err) {
    next(err)
  }
}

export async function getSpending(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as BalancesQuery
    res.json({ data: await statsService.spending(user.id, query) })
  } catch (err) {
    next(err)
  }
}
