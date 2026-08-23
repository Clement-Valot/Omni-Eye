// backend/src/routes/transactions.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { TransactionQuerySchema } from '../types/transaction'
import { listTransactions } from '../controllers/transactions.controller'

const router = Router()

// Toutes les routes transactions nécessitent un JWT Supabase valide — même
// pattern que routes/entries.ts et routes/bankConnections.ts.
router.use(authenticate)

router.get('/', validate(TransactionQuerySchema, 'query'), listTransactions)

export default router
