// backend/src/lib/errors.ts
import type { AppError } from '../middleware/errorHandler'

// Erreur prévue : son message est destiné à l'utilisateur.
export function appError(message: string, statusCode: number): AppError {
  const err = new Error(message) as AppError
  err.statusCode = statusCode
  return err
}
