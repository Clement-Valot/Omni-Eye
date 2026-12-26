// frontend/src/services/chores.ts
import { api } from './api'
import type { Chore, ChoreInput } from '@/types'

export const choresApi = {
  list: async (): Promise<Chore[]> => {
    const { data } = await api.get<{ data: Chore[] }>('/api/chores')
    return data.data
  },

  // Sans `id` : nouvelle tâche.
  save: async (id: string | undefined, chore: ChoreInput): Promise<void> => {
    if (id) await api.put(`/api/chores/${id}`, chore)
    else await api.post('/api/chores', chore)
  },

  complete: async (id: string): Promise<void> => {
    await api.post(`/api/chores/${id}/done`)
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/chores/${id}`)
  },
}
