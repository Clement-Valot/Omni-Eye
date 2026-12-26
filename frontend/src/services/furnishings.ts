// frontend/src/services/furnishings.ts
import { api } from './api'
import type { Furnishing, FurnishingInput } from '@/types'

export const furnishingsApi = {
  list: async (): Promise<Furnishing[]> => {
    const { data } = await api.get<{ data: Furnishing[] }>('/api/furnishings')
    return data.data
  },

  // Sans `id` : nouvel article.
  save: async (id: string | undefined, item: FurnishingInput): Promise<void> => {
    if (id) await api.put(`/api/furnishings/${id}`, item)
    else await api.post('/api/furnishings', item)
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/furnishings/${id}`)
  },
}
