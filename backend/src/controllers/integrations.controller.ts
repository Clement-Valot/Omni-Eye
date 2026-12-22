// backend/src/controllers/integrations.controller.ts
import { Request, Response, NextFunction } from 'express'
import { isProvider, type Provider } from '../integrations/registry'
import { appError } from '../lib/errors'
import { integrationsService } from '../services/integrations.service'
import { type AuthenticatedRequest, routeParam } from '../types/express'
import type { ConnectIntegrationDto } from '../types/integration'

function providerParam(req: Request): Provider {
  const provider = routeParam(req, 'provider')
  if (!isProvider(provider)) throw appError('Application inconnue', 404)
  return provider
}

export async function listIntegrations(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await integrationsService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function connectIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { credentials } = req.body as ConnectIntegrationDto
    res.json({ data: await integrationsService.connect(user.id, providerParam(req), credentials) })
  } catch (err) {
    next(err)
  }
}

export async function syncIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const result = await integrationsService.sync(user.id, providerParam(req))
    if (!result) throw appError('Application non connectée', 404)
    res.json({ data: result })
  } catch (err) {
    next(err)
  }
}

export async function removeIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const removed = await integrationsService.remove(user.id, providerParam(req))
    if (!removed) throw appError('Application non connectée', 404)
    res.status(204).send()
  } catch (err) {
    next(err)
  }
}
