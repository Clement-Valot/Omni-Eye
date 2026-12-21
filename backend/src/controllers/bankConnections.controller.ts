// backend/src/controllers/bankConnections.controller.ts
import { Request, Response, NextFunction } from 'express'
import { type AuthenticatedRequest, routeParam } from '../types/express'
import { bankConnectionsService } from '../services/bankConnections.service'
import * as enableBanking from '../lib/enableBanking'
import type { StartAuthorizationDto } from '../types/bankConnection'
import type { AppError } from '../middleware/errorHandler'

function notFoundError(message: string): AppError {
  const err = new Error(message) as AppError
  err.statusCode = 404
  return err
}

export async function listAspsps(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const country = typeof req.query.country === 'string' ? req.query.country : 'FR'
    const aspsps = await enableBanking.listAspsps(country)
    res.json({ data: aspsps })
  } catch (err) {
    next(err)
  }
}

export async function listBankConnections(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const data = await bankConnectionsService.list(user.id)
    res.json({ data })
  } catch (err) {
    next(err)
  }
}

export async function authorizeBankConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const dto = req.body as StartAuthorizationDto
    const { url } = await bankConnectionsService.startAuthorization(user.id, dto)
    res.status(201).json({ data: { redirectUrl: url } })
  } catch (err) {
    next(err)
  }
}

// Route PUBLIQUE (pas de JWT Supabase) : c'est Enable Banking qui redirige le
// navigateur de l'utilisateur ici après le parcours PSD2 chez sa banque.
// authState (paramètre `state`) est le seul jeton de sécurité de cet appel —
// voir bankConnectionsService.handleCallback.
export async function bankConnectionCallback(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : null
    const state = typeof req.query.state === 'string' ? req.query.state : null

    if (!code || !state) {
      // Redirection relative : front et API partagent la même origine.
      res.redirect('/finance?bank_connection=error')
      return
    }

    const { success } = await bankConnectionsService.handleCallback(code, state)
    res.redirect(`/finance?bank_connection=${success ? 'success' : 'error'}`)
  } catch (err) {
    next(err)
  }
}

export async function syncBankConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const result = await bankConnectionsService.sync(user.id, routeParam(req, 'id'))
    if (result === null) {
      next(notFoundError('Bank connection not found'))
      return
    }
    // { balances: Entry[], transactionsUpserted: number } — le front affiche
    // les deux compteurs séparément (cf. BankConnections.tsx).
    res.json({ data: result })
  } catch (err) {
    next(err)
  }
}

export async function removeBankConnection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const deleted = await bankConnectionsService.remove(user.id, routeParam(req, 'id'))
    if (!deleted) {
      next(notFoundError('Bank connection not found'))
      return
    }
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
