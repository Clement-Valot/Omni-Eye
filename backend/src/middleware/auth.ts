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

export const MCP_PATH = '/api/mcp'
// Emplacement imposé par la RFC 9728 pour la ressource MCP_PATH.
export const RESOURCE_METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`

interface SupabaseJwtPayload {
  sub: string
  email?: string
  role?: string
  // Posé par le serveur OAuth de Supabase : jeton remis à une application
  // tierce (Claude), et non session ouverte dans Omni Eye.
  client_id?: string
}

// Supabase signe les deux sortes de jetons avec la même clé et ne limite pas
// leur portée : sans ce tri, le jeton confié à Claude ouvrirait toute l'API.
function requireToken(kind: 'session' | 'application', challenge?: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const refuse = (error: string): void => {
      if (challenge) res.set('WWW-Authenticate', challenge)
      res.status(401).json({ error })
    }

    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      refuse('Missing or malformed Authorization header')
      return
    }

    try {
      const { payload } = await jwtVerify<SupabaseJwtPayload>(authHeader.slice(7), JWKS)
      if ((payload.client_id !== undefined) !== (kind === 'application')) {
        refuse('Token not accepted here')
        return
      }
      ;(req as AuthenticatedRequest).user = {
        id: payload.sub,
        email: payload.email ?? '',
        role: payload.role ?? 'authenticated',
      }
    } catch (err) {
      // Logué en dev/staging uniquement : la raison précise (signature
      // invalide, alg non supporté, JWKS injoignable...) est utile pour
      // diagnostiquer sans exposer de détail au client.
      if (env.NODE_ENV !== 'production') {
        console.error('JWT verification failed:', err instanceof Error ? err.message : err)
      }
      refuse('Invalid or expired token')
      return
    }
    next()
  }
}

export const authenticate = requireToken('session')

// Le défi indique à Claude où demander l'accès.
export const authenticateMcp = requireToken(
  'application',
  `Bearer resource_metadata="${env.APP_URL}${RESOURCE_METADATA_PATH}"`,
)
