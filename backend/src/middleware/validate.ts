// backend/src/middleware/validate.ts
import { Request, Response, NextFunction } from 'express'
import { ZodSchema } from 'zod'
import type { ZodType as ZodTypeV4 } from 'zod/v4'

type Target = 'body' | 'query' | 'params'

export function validate(schema: ZodSchema | ZodTypeV4, target: Target = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target])
    if (!result.success) {
      res.status(422).json({
        error: 'Validation error',
        details: result.error.flatten().fieldErrors,
      })
      return
    }
    if (target === 'query') {
      // Express 5 : req.query est un getter recalculé à chaque accès (pas
      // d'assignation possible). On le remplace par une propriété propre à la
      // requête pour que les controllers lisent la version coercée par Zod.
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        configurable: true,
        enumerable: true,
      })
    } else {
      req[target] = result.data
    }
    next()
  }
}
