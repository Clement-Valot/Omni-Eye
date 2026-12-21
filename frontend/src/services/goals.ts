// frontend/src/services/goals.ts
import { api } from './api'
import type { ApiResponse, CreateGoalInput, Domain, Goal, GoalStatus, UpdateGoalInput } from '@/types'

export interface GoalsQuery {
  domain?: Domain
  status?: GoalStatus
}

export const goalsApi = {
  list: async (query: GoalsQuery = {}): Promise<ApiResponse<Goal[]>> => {
    const { data } = await api.get<ApiResponse<Goal[]>>('/api/goals', { params: query })
    return data
  },

  create: async (input: CreateGoalInput): Promise<Goal> => {
    const { data } = await api.post<{ data: Goal }>('/api/goals', input)
    return data.data
  },

  update: async (id: string, input: UpdateGoalInput): Promise<Goal> => {
    const { data } = await api.patch<{ data: Goal }>(`/api/goals/${id}`, input)
    return data.data
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/api/goals/${id}`)
  },
}
