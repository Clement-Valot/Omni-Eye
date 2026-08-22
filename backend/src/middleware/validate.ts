// backend/src/middleware/validate.ts
import { Request, Response, NextFunction } from 'express'
import { ZodSchema } from 'zod'

type Target = 'body' | 'query' | 'params'

export function validate(schema: ZodSchema, target: Target = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target])
    if (!result.success) {
      res.status(422).json({
        error: 'Validation error',
        details: result.error.flatten().fieldErrors,
      })
      return
    }
    req[target] = result.data
    next()
  }
}
