// backend/src/controllers/portfolio.controller.ts
import { Request, Response, NextFunction } from 'express'
import { portfolioService } from '../services/portfolio.service'
import { AuthenticatedRequest } from '../types/express'
import type { SavePortfolioDto } from '../types/portfolio'

export async function getPortfolio(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await portfolioService.get(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function savePortfolio(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { positions } = req.body as SavePortfolioDto
    await portfolioService.save(user.id, positions)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
