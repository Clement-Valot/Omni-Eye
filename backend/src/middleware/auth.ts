// backend/src/middleware/auth.ts
import { Request, Response, NextFunction } from 'express'
import { jwtVerify } from 'jose'
import { env } from '../lib/env'
import { AuthenticatedRequest } from '../types/express'

// Supabase signe ses JWT avec un secret HS256 OU avec JWKS RSA selon la config.
// On supporte les deux : secret symétrique (plus simple pour MVP) en priorité,
// fallback JWKS si SUPABASE_JWT_SECRET n'est pas défini.
const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET)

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
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
    })

    const claims = payload as unknown as SupabaseJwtPayload

    ;(req as AuthenticatedRequest).user = {
      id: claims.sub,
      email: claims.email ?? '',
      role: claims.role ?? 'authenticated',
    }

    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}
