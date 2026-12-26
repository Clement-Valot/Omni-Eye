// backend/src/routes/investments.ts
import { Router } from 'express'
import { listInvestments, removeStatement, saveStatements } from '../controllers/investments.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { SaveStatementsSchema, StatementParamsSchema } from '../types/investment'

const router = Router()

router.use(authenticate)

router.get('/', listInvestments)
router.post('/statements', validate(SaveStatementsSchema), saveStatements)
router.delete('/:id/statements/:date', validate(StatementParamsSchema, 'params'), removeStatement)

export default router
