// frontend/src/services/agents.ts
import { api } from './api'
import type { AgentPublication } from '@/types'

export const agentsApi = {
  turabdos: async (): Promise<AgentPublication | null> => {
    const { data } = await api.get<{ data: AgentPublication | null }>('/api/agents/turabdos')
    return data.data
  },
}
