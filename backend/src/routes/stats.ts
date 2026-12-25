// backend/src/routes/stats.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { BalancesQuerySchema, StreakQuerySchema, TrendsQuerySchema } from '../types/stats'
import { getBalances, getSpending, getStreak, getTrends } from '../controllers/stats.controller'

const router = Router()

router.use(authenticate)

router.get('/streak', validate(StreakQuerySchema, 'query'), getStreak)
router.get('/trends', validate(TrendsQuerySchema, 'query'), getTrends)
router.get('/balances', validate(BalancesQuerySchema, 'query'), getBalances)
router.get('/spending', validate(BalancesQuerySchema, 'query'), getSpending)

export default router
