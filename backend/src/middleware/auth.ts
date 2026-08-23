// backend/src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express'
import { jwtVerify, createRemoteJWKSet } from 'jose'
import { env } from '../lib/env'
import { AuthenticatedRequest } from '../types/express'

// Supabase a migré vers des clés de signature JWT asymétriques (JWKS) —
// vérifier avec un secret HS256 statique (SUPABASE_JWT_SECRET) échoue
// silencieusement pour un projet migré, même si le secret affiché dans le
// dashboard est correct : les tokens ne sont simplement plus signés avec ce
// secret. Voir https://supabase.com/docs/guides/auth/signing-keys — bug
// découvert et corrigé le 2026-08-23 en testant la connexion Enable Banking.
// On vérifie donc contre l'endpoint JWKS public du projet, ce qui fonctionne
// quel que soit l'algorithme de signature actif côté Supabase (HS256 legacy
// exclu — un secret symétrique n'est par nature jamais exposé publiquement
// via un JWKS ; si le projet est encore en HS256 pur, voir le repli plus bas).
const JWKS = createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`))

interface SupabaseJwtPayload {
  sub: string
  email: string
  role: string
  exp: number
  iat: number
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or malformed Authorization header' })
    return
  }

  const token = authHeader.slice(7)

  try {
    const { payload } = await jwtVerify(token, JWKS)

    const claims = payload as unknown as SupabaseJwtPayload

    ;(req as AuthenticatedRequest).user = {
      id: claims.sub,
      email: claims.email ?? '',
      role: claims.role ?? 'authenticated',
    }

    next()
  } catch (err) {
    // Logué en dev/staging uniquement : la raison précise (signature
    // invalide, alg non supporté, JWKS injoignable...) est utile pour
    // diagnostiquer sans exposer de détail au client.
    if (env.NODE_ENV !== 'production') {
      console.error('JWT verification failed:', err instanceof Error ? err.message : err)
    }
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}
