// frontend/src/services/entries.ts
import { api } from './api'
import type { ApiResponse, CreateEntryInput, Domain, Entry, UpdateEntryInput } from '@/types'

export interface EntriesQuery {
  domain?: Domain
  from?: string
  to?: string
  excludeSource?: string // sources séparées par des virgules
  limit?: number
  offset?: number
}

export const entriesApi = {
  list: async (query: EntriesQuery = {}): Promise<ApiResponse<Entry[]>> => {
    const { data } = await api.get<ApiResponse<Entry[]>>('/api/entries', { params: query })
    return data
  },

  create: async (input: CreateEntryInput): Promise<Entry> => {
    const { data } = await api.post<{ data: Entry }>('/api/entries', input)
    return data.data
  },

  update: async (id: string, input: UpdateEntryInput): Promise<Entry> => {
    const { data } = await api.patch<{ data: Entry }>(`/api/entries/${id}`, input)
    return data.data
  },

  remove: async (id: string): Promise<void> => {
    // 404 = déjà supprimée (autre onglet, double clic) : le but est atteint.
    await api.delete(`/api/entries/${id}`, {
      validateStatus: (status) => (status >= 200 && status < 300) || status === 404,
    })
  },
}
