// backend/src/controllers/integrations.controller.ts
import { Request, Response, NextFunction } from 'express'
import { isFileProvider, isProvider, isPullProvider, isPushProvider, type Provider } from '../integrations/registry'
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

export async function getAgenda(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    // Contient tous les rendez-vous : jamais en cache.
    res.set('Cache-Control', 'no-store').json({ data: await integrationsService.agenda(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function getTodoList(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.set('Cache-Control', 'no-store').json({ data: await integrationsService.todoList(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function getWatchLibrary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await integrationsService.watchLibrary(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function getBookmarks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await integrationsService.bookmarks(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function getBookmarkPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const { url } = req.query
    if (typeof url !== 'string') throw appError('Adresse manquante', 422)
    const preview = await integrationsService.bookmarkPreview(user.id, url)
    // Gardé par le navigateur seul : un site n'est relu qu'une fois par mois,
    // ou le lendemain s'il n'avait rien à montrer.
    if (!preview) {
      res.set('Cache-Control', 'private, max-age=86400').status(204).send()
      return
    }
    res
      .set({
        'Cache-Control': 'private, max-age=2592000',
        'Content-Type': preview.type,
        'X-Preview-Kind': preview.kind,
      })
      .send(preview.body)
  } catch (err) {
    next(err)
  }
}

export async function connectIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const provider = providerParam(req)
    if (isFileProvider(provider)) throw appError("Cette application s'importe par fichier", 409)
    const { credentials } = req.body as ConnectIntegrationDto
    const data = isPushProvider(provider)
      ? await integrationsService.connectPush(user.id, provider)
      : await integrationsService.connect(user.id, provider, credentials)
    // Peut contenir un jeton : jamais en cache.
    res.set('Cache-Control', 'no-store').json({ data })
  } catch (err) {
    next(err)
  }
}

export async function authorizeIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const provider = providerParam(req)
    if (!isPullProvider(provider)) throw appError("Cette application ne demande pas d'autorisation", 409)
    const { credentials } = req.body as ConnectIntegrationDto
    // Contient un code d'accès : jamais en cache.
    res.set('Cache-Control', 'no-store').json({ data: await integrationsService.authorize(provider, credentials) })
  } catch (err) {
    next(err)
  }
}

export async function syncIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const provider = providerParam(req)
    if (!isPullProvider(provider)) throw appError('Cette application ne peut pas être relue à la demande', 409)
    const result = await integrationsService.sync(user.id, provider)
    if (!result) throw appError('Application non connectée', 404)
    res.json({ data: result })
  } catch (err) {
    next(err)
  }
}

// Hors `authenticate` : l'app iPhone n'a pas de session, elle présente le jeton
// d'envoi créé à la connexion.
export async function ingestIntegration(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const provider = providerParam(req)
    if (!isPushProvider(provider)) throw appError("Cette application n'accepte pas d'envoi", 404)
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
    const result = token ? await integrationsService.ingest(provider, token.trim(), req.body) : null
    if (!result) throw appError("Jeton d'envoi refusé", 401)
    res.json({ data: result })
  } catch (err) {
    next(err)
  }
}

export async function importIntegrationFile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    const provider = providerParam(req)
    if (!isFileProvider(provider)) throw appError("Cette application ne s'importe pas par fichier", 409)
    res.json({ data: await integrationsService.importFile(user.id, provider, req.body) })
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
