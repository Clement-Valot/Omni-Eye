// backend/src/controllers/business.controller.ts
import { Request, Response, NextFunction } from 'express'
import { appError } from '../lib/errors'
import { businessService } from '../services/business.service'
import type { SaveBusinessNoteDto } from '../types/business'
import { routeParam, type AuthenticatedRequest } from '../types/express'

export async function listBusinessNotes(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await businessService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function createBusinessNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await businessService.create(user.id, req.body as SaveBusinessNoteDto)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function updateBusinessNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await businessService.update(user.id, routeParam(req, 'id'), req.body as SaveBusinessNoteDto))) throw appError('Fiche introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeBusinessNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await businessService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
