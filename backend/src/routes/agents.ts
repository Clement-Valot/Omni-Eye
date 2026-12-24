import { Router } from 'express'
import { finishAction, getBudget, getJournal, getPublication, reopenAction } from '../controllers/agents.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { FinishActionSchema } from '../types/agent'

const router = Router()

router.use(authenticate)

router.get('/gauthieriche/budget', getBudget)
router.get('/:agent', getPublication)
router.get('/:agent/journal', getJournal)
router.post('/:agent/journal', validate(FinishActionSchema), finishAction)
router.delete('/:agent/journal/:id', reopenAction)

export default router
