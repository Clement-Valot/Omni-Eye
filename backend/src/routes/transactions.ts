// backend/src/routes/transactions.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import {
  AssignCategorySchema,
  BudgetOperationsQuerySchema,
  BudgetQuerySchema,
  SaveNoteSchema,
  SpendingQuerySchema,
  TransactionQuerySchema,
} from '../types/transaction'
import {
  assignCategory,
  getBudget,
  getRecurring,
  listBudgetOperations,
  listCategories,
  listSpending,
  listTransactions,
  saveNote,
} from '../controllers/transactions.controller'

const router = Router()

// Toutes les routes transactions nécessitent un JWT Supabase valide — même
// pattern que routes/entries.ts et routes/bankConnections.ts.
router.use(authenticate)

router.get('/', validate(TransactionQuerySchema, 'query'), listTransactions)
router.get('/categories', listCategories)
router.get('/budget', validate(BudgetQuerySchema, 'query'), getBudget)
router.get('/budget/operations', validate(BudgetOperationsQuerySchema, 'query'), listBudgetOperations)
router.get('/spending', validate(SpendingQuerySchema, 'query'), listSpending)
router.get('/recurring', getRecurring)
router.patch('/:id/category', validate(AssignCategorySchema), assignCategory)
router.patch('/:id/note', validate(SaveNoteSchema), saveNote)

export default router
