// backend/src/middleware/errorHandler.ts
import { Request, Response, NextFunction } from 'express'
import { env } from '../lib/env'

export interface AppError extends Error {
  statusCode?: number
  code?: string
  // Détail par champ, renvoyé tel quel (même forme que validate()).
  details?: Record<string, string[]>
}

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const statusCode = err.statusCode ?? 500
  // Sans statusCode, l'erreur n'est pas prévue (Prisma, réseau, bug) : son
  // message peut décrire le schéma ou l'infra, il reste dans les logs.
  const isUnexpected = err.statusCode === undefined
  const message =
    isUnexpected && env.NODE_ENV === 'production' ? 'Internal server error' : err.message

  if (isUnexpected || env.NODE_ENV !== 'production') {
    console.error(`[${statusCode}] ${err.message}`, err.stack)
  }

  res.status(statusCode).json({
    error: message,
    ...(err.details && { details: err.details }),
    ...(env.NODE_ENV !== 'production' && { stack: err.stack }),
  })
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Route not found' })
}
