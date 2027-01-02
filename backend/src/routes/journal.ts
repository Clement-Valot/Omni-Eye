import { Router } from 'express'
import { createJournalEntry, listJournal, removeJournalEntry, updateJournalEntry } from '../controllers/journal.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { CreateJournalSchema, JournalParamsSchema, UpdateJournalSchema } from '../types/journal'

const router = Router()

router.use(authenticate)

router.get('/', listJournal)
router.post('/', validate(CreateJournalSchema), createJournalEntry)
router.put('/:id', validate(JournalParamsSchema, 'params'), validate(UpdateJournalSchema), updateJournalEntry)
router.delete('/:id', validate(JournalParamsSchema, 'params'), removeJournalEntry)

export default router
