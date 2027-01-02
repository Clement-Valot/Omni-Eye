// frontend/src/services/business.ts
import { api } from './api'
import type { BusinessNote, BusinessNoteInput } from '@/types/business'

export const businessApi = {
  list: async (): Promise<BusinessNote[]> => (await api.get<{ data: BusinessNote[] }>('/api/business')).data.data,
  // Sans `id` : nouvelle fiche.
  save: async (id: string | undefined, note: BusinessNoteInput): Promise<void> => void (await (id ? api.put(`/api/business/${id}`, note) : api.post('/api/business', note))),
  remove: async (id: string): Promise<void> => void (await api.delete(`/api/business/${id}`)),
}
