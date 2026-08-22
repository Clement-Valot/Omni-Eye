// backend/src/routes/entries.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { CreateEntrySchema, UpdateEntrySchema, EntryQuerySchema } from '../types/entry'
import {
  listEntries,
  getEntry,
  createEntry,
  updateEntry,
  deleteEntry,
} from '../controllers/entries.controller'

const router = Router()

// Toutes les routes entries nécessitent un JWT Supabase valide.
router.use(authenticate)

router.get('/', validate(EntryQuerySchema, 'query'), listEntries)
router.get('/:id', getEntry)
router.post('/', validate(CreateEntrySchema), createEntry)
router.patch('/:id', validate(UpdateEntrySchema), updateEntry)
router.delete('/:id', deleteEntry)

export default router
