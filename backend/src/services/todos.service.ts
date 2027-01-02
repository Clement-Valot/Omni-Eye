// backend/src/services/todos.service.ts
//
// Travaux et décoration de l'appartement, modifiés dans Omni Eye.
import type { SaveTodoDto } from '../types/todo'
import { journalService } from './journal.service'
import { keyedState } from './keyedState'

export const TODOS_PROVIDER = 'apartment_todos'

interface StoredTodo extends SaveTodoDto {
  creeLe: string // ordre d'affichage
  fait: boolean
  faitLe: string | null // null aussi pour un élément repris déjà fait
}

export type Todo = StoredTodo & { id: string }

const store = keyedState<StoredTodo>(TODOS_PROVIDER, 'Travaux et décoration')

export const todosService = {
  // Dans l'ordre d'ajout.
  async list(userId: string): Promise<Todo[]> {
    return Object.entries(await store.read(userId))
      .map(([id, todo]) => ({ id, ...todo }))
      .sort((a, b) => a.creeLe.localeCompare(b.creeLe))
  },

  create: (userId: string, todo: SaveTodoDto): Promise<void> =>
    store.add(userId, { ...todo, creeLe: new Date().toISOString(), fait: false, faitLe: null }),
  update: (userId: string, id: string, todo: SaveTodoDto): Promise<boolean> => store.patch(userId, id, todo),
  setDone: (userId: string, id: string, fait: boolean): Promise<boolean> =>
    store.patch(userId, id, { fait, faitLe: fait ? new Date().toISOString() : null }),
  async remove(userId: string, id: string): Promise<void> {
    await store.remove(userId, id)
    await journalService.removeTargets(userId, [`travaux|${id}`])
  },
}
