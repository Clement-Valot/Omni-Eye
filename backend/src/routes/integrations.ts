// backend/src/routes/integrations.ts
import { Router } from 'express'
import {
  connectIntegration,
  listIntegrations,
  removeIntegration,
  syncIntegration,
} from '../controllers/integrations.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { ConnectIntegrationSchema } from '../types/integration'

const router = Router()

router.use(authenticate)

router.get('/', listIntegrations)
router.put('/:provider', validate(ConnectIntegrationSchema), connectIntegration)
router.post('/:provider/sync', syncIntegration)
router.delete('/:provider', removeIntegration)

export default router
