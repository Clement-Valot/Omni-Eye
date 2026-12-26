// backend/src/controllers/furnishings.controller.ts
import { Request, Response, NextFunction } from 'express'
import { appError } from '../lib/errors'
import { furnishingsService } from '../services/furnishings.service'
import { routeParam, type AuthenticatedRequest } from '../types/express'
import type { SaveFurnishingDto } from '../types/furnishing'

export async function listFurnishings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await furnishingsService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function createFurnishing(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await furnishingsService.create(user.id, req.body as SaveFurnishingDto)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function updateFurnishing(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await furnishingsService.update(user.id, routeParam(req, 'id'), req.body as SaveFurnishingDto))) throw appError('Article introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeFurnishing(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await furnishingsService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
