import { Router } from 'express'
import { getPublication } from '../controllers/agents.controller'
import { authenticate } from '../middleware/auth'

const router = Router()

router.use(authenticate)

router.get('/:agent', getPublication)

export default router
