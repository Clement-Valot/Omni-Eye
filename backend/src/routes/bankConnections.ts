// backend/src/routes/bankConnections.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { StartAuthorizationSchema } from '../types/bankConnection'
import {
  listAspsps,
  listBankConnections,
  authorizeBankConnection,
  bankConnectionCallback,
  syncBankConnection,
  removeBankConnection,
} from '../controllers/bankConnections.controller'

const router = Router()

// PUBLIQUE : Enable Banking redirige le navigateur ici sans JWT Supabase.
// Doit être déclarée AVANT le router.use(authenticate) ci-dessous.
router.get('/callback', bankConnectionCallback)

// Toutes les autres routes nécessitent un JWT Supabase valide (même pattern
// que routes/entries.ts).
router.use(authenticate)

router.get('/aspsps', listAspsps)
router.get('/', listBankConnections)
router.post('/authorize', validate(StartAuthorizationSchema), authorizeBankConnection)
router.post('/:id/sync', syncBankConnection)
router.delete('/:id', removeBankConnection)

export default router
