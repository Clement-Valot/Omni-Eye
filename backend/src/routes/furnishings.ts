// backend/src/routes/furnishings.ts
import { Router } from 'express'
import { createFurnishing, listFurnishings, removeFurnishing, updateFurnishing } from '../controllers/furnishings.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { FurnishingParamsSchema, SaveFurnishingSchema } from '../types/furnishing'

const router = Router()

router.use(authenticate)

router.get('/', listFurnishings)
router.post('/', validate(SaveFurnishingSchema), createFurnishing)
router.put('/:id', validate(FurnishingParamsSchema, 'params'), validate(SaveFurnishingSchema), updateFurnishing)
router.delete('/:id', validate(FurnishingParamsSchema, 'params'), removeFurnishing)

export default router
