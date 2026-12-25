// backend/src/routes/portfolio.ts
import { Router } from 'express'
import { getPortfolio, savePortfolio } from '../controllers/portfolio.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { SavePortfolioSchema } from '../types/portfolio'

const router = Router()

router.use(authenticate)

router.get('/', getPortfolio)
router.put('/', validate(SavePortfolioSchema), savePortfolio)

export default router
