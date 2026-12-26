// backend/src/routes/integrations.ts
import { Router } from 'express'
import {
  authorizeIntegration,
  connectIntegration,
  getAgenda,
  getBookmarkPreview,
  getBookmarks,
  getTodoList,
  getWatchLibrary,
  importIntegrationFile,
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
router.get('/google_calendar/events', getAgenda)
router.get('/notion/todo', getTodoList)
router.get('/tv_time/library', getWatchLibrary)
router.get('/chrome_bookmarks/library', getBookmarks)
router.get('/chrome_bookmarks/preview', getBookmarkPreview)
router.put('/:provider', validate(ConnectIntegrationSchema), connectIntegration)
router.post('/:provider/authorize', validate(ConnectIntegrationSchema), authorizeIntegration)
router.post('/:provider/sync', syncIntegration)
router.post('/:provider/import', importIntegrationFile)
router.delete('/:provider', removeIntegration)

export default router
