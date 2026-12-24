import { api } from './api'
import type { AgentPublication, BudgetTracking, FinishActionInput, FinishedAction } from '@/types'

export type AgentId = 'turabdos' | 'gauthieriche'

export const agentsApi = {
  publication: async (agent: AgentId): Promise<AgentPublication | null> => {
    const { data } = await api.get<{ data: AgentPublication | null }>(`/api/agents/${agent}`)
    return data.data
  },

  journal: async (agent: AgentId): Promise<FinishedAction[]> => {
    const { data } = await api.get<{ data: FinishedAction[] }>(`/api/agents/${agent}/journal`)
    return data.data
  },

  finishAction: async (agent: AgentId, action: FinishActionInput): Promise<void> => {
    await api.post(`/api/agents/${agent}/journal`, action)
  },

  reopenAction: async (agent: AgentId, id: string): Promise<void> => {
    await api.delete(`/api/agents/${agent}/journal/${id}`)
  },

  budget: async (): Promise<BudgetTracking | null> => {
    const { data } = await api.get<{ data: BudgetTracking | null }>('/api/agents/gauthieriche/budget')
    return data.data
  },
}
