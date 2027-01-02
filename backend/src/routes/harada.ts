import { Router } from 'express'
import { clearHaradaCell, readHarada, saveHaradaCell } from '../controllers/harada.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { HaradaParamsSchema, SaveHaradaCellSchema } from '../types/harada'

const router = Router()

router.use(authenticate)

router.get('/', readHarada)
router.put('/:id', validate(HaradaParamsSchema, 'params'), validate(SaveHaradaCellSchema), saveHaradaCell)
router.delete('/:id', validate(HaradaParamsSchema, 'params'), clearHaradaCell)

export default router
