// backend/src/controllers/domainTasks.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import { domainTasksService } from '../services/domainTasks.service'
import type { SaveDomainTaskDto, TaskDoneDto } from '../types/domainTask'
import { routeParam, type AuthenticatedRequest } from '../types/express'

export async function listDomainTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await domainTasksService.list(user.id, parisDay(new Date())) })
  } catch (err) {
    next(err)
  }
}

export async function createDomainTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.status(201).json({ data: { id: await domainTasksService.create(user.id, req.body as SaveDomainTaskDto) } })
  } catch (err) {
    next(err)
  }
}

export async function updateDomainTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await domainTasksService.update(user.id, routeParam(req, 'id'), req.body as SaveDomainTaskDto))) throw appError('Action introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function setDomainTaskDone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { derniere } = req.body as TaskDoneDto
    if (derniere !== null && derniere > parisDay(new Date())) throw appError('La dernière fois est dans le futur', 422)
    if (!(await domainTasksService.setDone(user.id, routeParam(req, 'id'), derniere))) throw appError('Action introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeDomainTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await domainTasksService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
