// backend/src/routes/sheet.ts
import { Router } from 'express'
import { createSheetItem, listSheet, removeSheetItem, updateSheetItem } from '../controllers/sheet.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { SaveSheetItemSchema, SheetParamsSchema } from '../types/sheet'

const router = Router()

router.use(authenticate)

router.get('/', listSheet)
router.post('/', validate(SaveSheetItemSchema), createSheetItem)
router.put('/:id', validate(SheetParamsSchema, 'params'), validate(SaveSheetItemSchema), updateSheetItem)
router.delete('/:id', validate(SheetParamsSchema, 'params'), removeSheetItem)

export default router
