// backend/src/controllers/journal.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import { journalService } from '../services/journal.service'
import type { CreateJournalDto, UpdateJournalDto } from '../types/journal'
import { routeParam, type AuthenticatedRequest } from '../types/express'

function assertPast(date: string): void {
  if (date > parisDay(new Date())) throw appError('La date est dans le futur', 422)
}

export async function listJournal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await journalService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function createJournalEntry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const entry = req.body as CreateJournalDto
    assertPast(entry.date)
    res.status(201).json({ data: { id: await journalService.create(user.id, entry) } })
  } catch (err) {
    next(err)
  }
}

export async function updateJournalEntry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const entry = req.body as UpdateJournalDto
    assertPast(entry.date)
    if (!(await journalService.update(user.id, routeParam(req, 'id'), entry))) throw appError('Commentaire introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeJournalEntry(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await journalService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
