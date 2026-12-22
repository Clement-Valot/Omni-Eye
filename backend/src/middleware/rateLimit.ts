import { env as cfEnv } from 'cloudflare:workers'
import { NextFunction, Request, Response } from 'express'

// Par IP et AVANT l'authentification : protège aussi la vérification JWT et
// /api/health, qui interroge la BDD sans jeton. Compteur approximatif et propre
// à chaque datacenter Cloudflare : un frein aux abus, pas un quota exact.
export async function rateLimit(req: Request, res: Response, next: NextFunction): Promise<void> {
  // Posé par Cloudflare, non falsifiable par le client (contrairement à
  // X-Forwarded-For). Absent seulement en local.
  const ip = req.get('cf-connecting-ip') ?? 'local'

  const { success } = await cfEnv.API_RATE_LIMITER.limit({ key: ip })
  if (!success) {
    res.set('Retry-After', '60')
    res.status(429).json({ error: 'Trop de requêtes, réessaie dans une minute' })
    return
  }
  next()
}
