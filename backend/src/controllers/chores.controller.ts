// backend/src/controllers/chores.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import { choresService } from '../services/chores.service'
import type { SaveChoreDto } from '../types/chore'
import { routeParam, type AuthenticatedRequest } from '../types/express'

function choreBody(req: Request): SaveChoreDto {
  const chore = req.body as SaveChoreDto
  if (chore.derniere !== null && chore.derniere > parisDay(new Date())) throw appError('La dernière fois est dans le futur', 422)
  return chore
}

export async function listChores(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await choresService.list(user.id, parisDay(new Date())) })
  } catch (err) {
    next(err)
  }
}

export async function createChore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await choresService.create(user.id, choreBody(req))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function updateChore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await choresService.update(user.id, routeParam(req, 'id'), choreBody(req)))) throw appError('Tâche introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function completeChore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await choresService.complete(user.id, routeParam(req, 'id'), parisDay(new Date())))) throw appError('Tâche introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeChore(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await choresService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
