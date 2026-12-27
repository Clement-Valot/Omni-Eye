// backend/src/controllers/sheet.controller.ts
import { Request, Response, NextFunction } from 'express'
import { appError } from '../lib/errors'
import { sheetService } from '../services/sheet.service'
import { routeParam, type AuthenticatedRequest } from '../types/express'
import type { SaveSheetItemDto } from '../types/sheet'

export async function listSheet(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await sheetService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function createSheetItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await sheetService.create(user.id, req.body as SaveSheetItemDto)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function updateSheetItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await sheetService.update(user.id, routeParam(req, 'id'), req.body as SaveSheetItemDto))) throw appError('Élément introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeSheetItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await sheetService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
