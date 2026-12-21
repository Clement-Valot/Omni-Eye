// backend/src/types/express.ts
import { Request } from 'express'

export interface AuthenticatedRequest extends Request {
  user: {
    id: string
    email: string
    role: string
  }
}

// Express 5 type req.params en `string | string[]` (wildcards nommés). Les
// routes de cette API n'utilisent que des segments simples (`/:id`) : on
// garantit ici le type string plutôt que de caster à chaque appel.
export function routeParam(req: Request, name: string): string {
  const value = req.params[name]
  if (typeof value !== 'string') {
    throw new Error(`Route parameter "${name}" is missing or not a single segment`)
  }
  return value
}
