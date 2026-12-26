// frontend/src/services/todos.ts
import { api } from './api'
import type { Todo, TodoInput } from '@/types'

export const todosApi = {
  list: async (): Promise<Todo[]> => {
    const { data } = await api.get<{ data: Todo[] }>('/api/todos')
    return data.data
  },

  // Sans `id` : nouvel élément.
  save: async (id: string | undefined, todo: TodoInput): Promise<void> => {
    if (id) await api.put(`/api/todos/${id}`, todo)
    else await api.post('/api/todos', todo)
  },

  setDone: async (id: string, fait: boolean): Promise<void> => {
    await api.put(`/api/todos/${id}/done`, { fait })
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/todos/${id}`)
  },
}
