// frontend/src/services/journal.ts
import { api } from './api'
import type { JournalEntry, JournalInput, JournalTarget } from '@/types/harada'

export const journalApi = {
  list: async (): Promise<JournalEntry[]> => (await api.get<{ data: JournalEntry[] }>('/api/journal')).data.data,
  create: async (entry: JournalInput & { cible: JournalTarget }): Promise<string> => (await api.post<{ data: { id: string } }>('/api/journal', entry)).data.data.id,
  update: async (id: string, entry: JournalInput): Promise<void> => void (await api.put(`/api/journal/${id}`, entry)),
  remove: async (id: string): Promise<void> => void (await api.delete(`/api/journal/${id}`)),
}
