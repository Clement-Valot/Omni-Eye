import { Router } from 'express'
import { createBusinessNote, listBusinessNotes, removeBusinessNote, updateBusinessNote } from '../controllers/business.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { BusinessParamsSchema, SaveBusinessNoteSchema } from '../types/business'

const router = Router()

router.use(authenticate)

router.get('/', listBusinessNotes)
router.post('/', validate(SaveBusinessNoteSchema), createBusinessNote)
router.put('/:id', validate(BusinessParamsSchema, 'params'), validate(SaveBusinessNoteSchema), updateBusinessNote)
router.delete('/:id', validate(BusinessParamsSchema, 'params'), removeBusinessNote)

export default router
