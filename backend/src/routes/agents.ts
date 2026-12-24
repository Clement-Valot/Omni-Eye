import { Router } from 'express'
import { clearPublication, getPublication } from '../controllers/agents.controller'
import { authenticate } from '../middleware/auth'

const router = Router()

router.use(authenticate)

router.get('/:agent', getPublication)
router.delete('/:agent', clearPublication)

export default router
