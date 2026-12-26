// backend/src/controllers/investments.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import { investmentsService } from '../services/investments.service'
import { AuthenticatedRequest } from '../types/express'
import type { SaveStatementsDto, StatementParams } from '../types/investment'

export async function listInvestments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await investmentsService.list(user.id, parisDay(new Date())) })
  } catch (err) {
    next(err)
  }
}

export async function saveStatements(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const body = req.body as SaveStatementsDto
    if (body.date > parisDay(new Date())) throw appError('La date du relevé est dans le futur', 422)
    await investmentsService.save(user.id, body)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeStatement(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { id, date } = req.params as unknown as StatementParams
    await investmentsService.remove(user.id, id, date)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
