// backend/src/controllers/stats.controller.ts
import type { NextFunction, Request, Response } from 'express'
import type { AuthenticatedRequest } from '../types/express'
import { statsService } from '../services/stats.service'
import type { StreakQuery } from '../types/stats'

export async function getStreak(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { today } = req.query as unknown as StreakQuery
    res.json({ data: await statsService.streak(user.id, today) })
  } catch (err) {
    next(err)
  }
}
