// backend/src/controllers/entries.controller.ts
import { Request, Response, NextFunction } from 'express'
import { type AuthenticatedRequest, routeParam } from '../types/express'
import { entriesService } from '../services/entries.service'
import type { CreateEntryDto, UpdateEntryDto, EntryQuery } from '../types/entry'
import type { AppError } from '../middleware/errorHandler'

function notFoundError(message: string): AppError {
  const err = new Error(message) as AppError
  err.statusCode = 404
  return err
}

export async function listEntries(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const query = req.query as unknown as EntryQuery
    const { data, total } = await entriesService.list(user.id, query)
    res.json({ data, total })
  } catch (err) {
    next(err)
  }
}

export async function getEntry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const entry = await entriesService.getById(user.id, routeParam(req, 'id'))
    if (!entry) {
      next(notFoundError('Entry not found'))
      return
    }
    res.json({ data: entry })
  } catch (err) {
    next(err)
  }
}

export async function createEntry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const dto = req.body as CreateEntryDto
    const entry = await entriesService.create(user.id, dto)
    res.status(201).json({ data: entry })
  } catch (err) {
    next(err)
  }
}

export async function updateEntry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const dto = req.body as UpdateEntryDto
    const entry = await entriesService.update(user.id, routeParam(req, 'id'), dto)
    if (!entry) {
      next(notFoundError('Entry not found'))
      return
    }
    res.json({ data: entry })
  } catch (err) {
    next(err)
  }
}

export async function deleteEntry(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const deleted = await entriesService.remove(user.id, routeParam(req, 'id'))
    if (!deleted) {
      next(notFoundError('Entry not found'))
      return
    }
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
