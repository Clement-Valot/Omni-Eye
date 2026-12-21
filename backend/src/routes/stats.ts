// backend/src/routes/stats.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { StreakQuerySchema } from '../types/stats'
import { getStreak } from '../controllers/stats.controller'

const router = Router()

router.use(authenticate)

router.get('/streak', validate(StreakQuerySchema, 'query'), getStreak)

export default router
