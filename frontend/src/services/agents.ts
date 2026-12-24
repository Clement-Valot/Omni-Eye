// frontend/src/services/agents.ts
import { api } from './api'
import type { AgentPublication, TurabdosPublication } from '@/types'

export const agentsApi = {
  turabdos: async (): Promise<AgentPublication<TurabdosPublication> | null> => {
    const { data } = await api.get<{ data: AgentPublication<TurabdosPublication> | null }>('/api/agents/turabdos')
    return data.data
  },
  clearTurabdos: async (): Promise<void> => {
    await api.delete('/api/agents/turabdos')
  },
}
