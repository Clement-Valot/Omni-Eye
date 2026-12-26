// backend/src/routes/todos.ts
import { Router } from 'express'
import { createTodo, listTodos, removeTodo, setTodoDone, updateTodo } from '../controllers/todos.controller'
import { authenticate } from '../middleware/auth'
import { validate } from '../middleware/validate'
import { SaveTodoSchema, TodoDoneSchema, TodoParamsSchema } from '../types/todo'

const router = Router()

router.use(authenticate)

router.get('/', listTodos)
router.post('/', validate(SaveTodoSchema), createTodo)
router.put('/:id', validate(TodoParamsSchema, 'params'), validate(SaveTodoSchema), updateTodo)
router.put('/:id/done', validate(TodoParamsSchema, 'params'), validate(TodoDoneSchema), setTodoDone)
router.delete('/:id', validate(TodoParamsSchema, 'params'), removeTodo)

export default router
