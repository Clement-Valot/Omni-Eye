// backend/src/routes/transactions.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { AssignCategorySchema, BudgetQuerySchema, TransactionQuerySchema } from '../types/transaction'
import { assignCategory, getBudget, getRecurring, listCategories, listTransactions } from '../controllers/transactions.controller'

const router = Router()

// Toutes les routes transactions nécessitent un JWT Supabase valide — même
// pattern que routes/entries.ts et routes/bankConnections.ts.
router.use(authenticate)

router.get('/', validate(TransactionQuerySchema, 'query'), listTransactions)
router.get('/categories', listCategories)
router.get('/budget', validate(BudgetQuerySchema, 'query'), getBudget)
router.get('/recurring', getRecurring)
router.patch('/:id/category', validate(AssignCategorySchema), assignCategory)

export default router
