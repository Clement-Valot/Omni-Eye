// backend/src/routes/integrations.ts
import { Router } from 'express'
import {
  connectIntegration,
  ingestIntegration,
  listIntegrations,
  removeIntegration,
  syncIntegration,
} from '../controllers/integrations.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { ConnectIntegrationSchema } from '../types/integration'

const router = Router()

// Avant `authenticate` : protégé par le jeton d'envoi, pas par une session.
router.post('/:provider/ingest', ingestIntegration)

router.use(authenticate)

router.get('/', listIntegrations)
router.put('/:provider', validate(ConnectIntegrationSchema), connectIntegration)
router.post('/:provider/sync', syncIntegration)
router.delete('/:provider', removeIntegration)

export default router
