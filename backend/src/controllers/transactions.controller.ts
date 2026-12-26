// backend/src/controllers/transactions.controller.ts
import { Request, Response, NextFunction } from 'express'
import { parisDay } from '../agents/tools'
import { appError } from '../lib/errors'
import { budgetService } from '../services/budget.service'
import { categoriesService } from '../services/categories.service'
import { notesService } from '../services/notes.service'
import { AuthenticatedRequest, routeParam } from '../types/express'
import { transactionsService } from '../services/transactions.service'
import type { AssignCategoryDto, BudgetOperationsQuery, BudgetQuery, SaveNoteDto, SpendingQuery, TransactionQuery } from '../types/transaction'

export async function listTransactions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as TransactionQuery
    const { data, total } = await transactionsService.list(user.id, query)
    res.json({ data, total })
  } catch (err) {
    next(err)
  }
}

export async function listCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await categoriesService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function assignCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { category } = req.body as AssignCategoryDto
    const result = await categoriesService.assign(user.id, routeParam(req, 'id'), category)
    if (!result) throw appError('Opération introuvable', 404)
    res.json({ data: result })
  } catch (err) {
    next(err)
  }
}

export async function getBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { periode } = req.query as unknown as BudgetQuery
    res.json({ data: await budgetService.period(user.id, parisDay(new Date()), periode) })
  } catch (err) {
    next(err)
  }
}

export async function listBudgetOperations(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { periode } = req.query as unknown as BudgetOperationsQuery
    res.json({ data: await budgetService.operations(user.id, parisDay(new Date()), periode) })
  } catch (err) {
    next(err)
  }
}

export async function listSpending(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { from, to } = req.query as unknown as SpendingQuery
    res.json({ data: await budgetService.spending(user.id, from, to) })
  } catch (err) {
    next(err)
  }
}

export async function saveNote(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { note } = req.body as SaveNoteDto
    if (!(await notesService.save(user.id, routeParam(req, 'id'), note))) throw appError('Opération introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function getRecurring(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await budgetService.calendar(user.id, parisDay(new Date())) })
  } catch (err) {
    next(err)
  }
}
