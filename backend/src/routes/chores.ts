// backend/src/routes/chores.ts
import { Router } from 'express'
import { completeChore, createChore, listChores, removeChore, updateChore } from '../controllers/chores.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { ChoreParamsSchema, SaveChoreSchema } from '../types/chore'

const router = Router()

router.use(authenticate)

router.get('/', listChores)
router.post('/', validate(SaveChoreSchema), createChore)
router.put('/:id', validate(ChoreParamsSchema, 'params'), validate(SaveChoreSchema), updateChore)
router.post('/:id/done', validate(ChoreParamsSchema, 'params'), completeChore)
router.delete('/:id', validate(ChoreParamsSchema, 'params'), removeChore)

export default router
