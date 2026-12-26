// backend/src/controllers/todos.controller.ts
import { Request, Response, NextFunction } from 'express'
import { appError } from '../lib/errors'
import { todosService } from '../services/todos.service'
import { routeParam, type AuthenticatedRequest } from '../types/express'
import type { SaveTodoDto, TodoDoneDto } from '../types/todo'

export async function listTodos(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    res.json({ data: await todosService.list(user.id) })
  } catch (err) {
    next(err)
  }
}

export async function createTodo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await todosService.create(user.id, req.body as SaveTodoDto)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function updateTodo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await todosService.update(user.id, routeParam(req, 'id'), req.body as SaveTodoDto))) throw appError('Élément introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function setTodoDone(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    if (!(await todosService.setDone(user.id, routeParam(req, 'id'), (req.body as TodoDoneDto).fait))) throw appError('Élément introuvable', 404)
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}

export async function removeTodo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { user } = req as AuthenticatedRequest
    await todosService.remove(user.id, routeParam(req, 'id'))
    res.status(204).end()
  } catch (err) {
    next(err)
  }
}
