import { Router } from 'express'
import { createDomainTask, listDomainTasks, removeDomainTask, setDomainTaskDone, updateDomainTask } from '../controllers/domainTasks.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { DomainTaskParamsSchema, SaveDomainTaskSchema, TaskDoneSchema } from '../types/domainTask'

const router = Router()

router.use(authenticate)

router.get('/', listDomainTasks)
router.post('/', validate(SaveDomainTaskSchema), createDomainTask)
router.put('/:id', validate(DomainTaskParamsSchema, 'params'), validate(SaveDomainTaskSchema), updateDomainTask)
router.put('/:id/done', validate(DomainTaskParamsSchema, 'params'), validate(TaskDoneSchema), setDomainTaskDone)
router.delete('/:id', validate(DomainTaskParamsSchema, 'params'), removeDomainTask)

export default router
