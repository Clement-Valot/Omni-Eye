// frontend/src/services/sheet.ts
import { api } from './api'
import type { SheetItem, SheetItemInput } from '@/types'

export const sheetApi = {
  list: async (): Promise<SheetItem[]> => {
    const { data } = await api.get<{ data: SheetItem[] }>('/api/apartment-sheet')
    return data.data
  },

  // Sans `id` : nouvel élément.
  save: async (id: string | undefined, item: SheetItemInput): Promise<void> => {
    if (id) await api.put(`/api/apartment-sheet/${id}`, item)
    else await api.post('/api/apartment-sheet', item)
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/apartment-sheet/${id}`)
  },
}
