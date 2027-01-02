// frontend/src/services/harada.ts
import { api } from './api'
import type { DomainTask, DomainTaskInput, HaradaCell, HaradaGrid } from '@/types/harada'

export const haradaApi = {
  read: async (): Promise<HaradaGrid> => (await api.get<{ data: HaradaGrid }>('/api/harada')).data.data,
  save: async (id: string, cell: HaradaCell): Promise<void> => void (await api.put(`/api/harada/${id}`, cell)),
  clear: async (id: string): Promise<void> => void (await api.delete(`/api/harada/${id}`)),
}

export const domainTasksApi = {
  list: async (): Promise<DomainTask[]> => (await api.get<{ data: DomainTask[] }>('/api/domain-tasks')).data.data,
  create: async (task: DomainTaskInput): Promise<string> => (await api.post<{ data: { id: string } }>('/api/domain-tasks', task)).data.data.id,
  update: async (id: string, task: DomainTaskInput): Promise<void> => void (await api.put(`/api/domain-tasks/${id}`, task)),
  // null : annule la coche.
  setDone: async (id: string, derniere: string | null): Promise<void> => void (await api.put(`/api/domain-tasks/${id}/done`, { derniere })),
  remove: async (id: string): Promise<void> => void (await api.delete(`/api/domain-tasks/${id}`)),
}
