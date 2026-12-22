import { NextFunction, Request, Response } from 'express'

// Réponses API uniquement : les assets reçoivent leurs en-têtes de
// frontend/public/_headers, que Cloudflare n'applique pas aux réponses du Worker.
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.set({
    // Données privées : aucun cache navigateur ou intermédiaire.
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Referrer-Policy': 'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
  })
  next()
}
