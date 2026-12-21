// backend/src/routes/goals.ts
import { Router } from 'express'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { CreateGoalSchema, GoalQuerySchema, UpdateGoalSchema } from '../types/goal'
import { createGoal, deleteGoal, listGoals, updateGoal } from '../controllers/goals.controller'

const router = Router()

router.use(authenticate)

router.get('/', validate(GoalQuerySchema, 'query'), listGoals)
router.post('/', validate(CreateGoalSchema), createGoal)
router.patch('/:id', validate(UpdateGoalSchema), updateGoal)
router.delete('/:id', deleteGoal)

export default router
