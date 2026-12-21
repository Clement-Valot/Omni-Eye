// backend/src/controllers/goals.controller.ts
import type { NextFunction, Request, Response } from 'express'
import { type AuthenticatedRequest, routeParam } from '../types/express'
import { goalsService } from '../services/goals.service'
import type { CreateGoalDto, GoalQuery, UpdateGoalDto } from '../types/goal'
import type { AppError } from '../middleware/errorHandler'

function notFoundError(): AppError {
  const err = new Error('Goal not found') as AppError
  err.statusCode = 404
  return err
}

export async function listGoals(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const data = await goalsService.list(user.id, req.query as unknown as GoalQuery)
    res.json({ data, total: data.length })
  } catch (err) {
    next(err)
  }
}

export async function createGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const goal = await goalsService.create(user.id, req.body as CreateGoalDto)
    res.status(201).json({ data: goal })
  } catch (err) {
    next(err)
  }
}

export async function updateGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const goal = await goalsService.update(user.id, routeParam(req, 'id'), req.body as UpdateGoalDto)
    if (!goal) {
      next(notFoundError())
      return
    }
    res.json({ data: goal })
  } catch (err) {
    next(err)
  }
}

export async function deleteGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const deleted = await goalsService.remove(user.id, routeParam(req, 'id'))
    if (!deleted) {
      next(notFoundError())
      return
    }
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
