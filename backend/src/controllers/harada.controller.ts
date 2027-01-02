// backend/src/controllers/harada.controller.ts
import { Request, Response, NextFunction } from 'express'
import { haradaService } from '../services/harada.service'
import { routeParam, type AuthenticatedRequest } from '../types/express'
import type { SaveHaradaCellDto } from '../types/harada'

export async function readHarada(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await haradaService.read(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function saveHaradaCell(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await haradaService.save(user.id, routeParam(req, 'id'), req.body as SaveHaradaCellDto)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function clearHaradaCell(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await haradaService.clear(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
