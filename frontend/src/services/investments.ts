// frontend/src/services/investments.ts
import { api } from './api'
import type { Investment, InvestmentId, SaveStatementsInput } from '@/types'

export const investmentsApi = {
  list: async (): Promise<Investment[]> => {
    const { data } = await api.get<{ data: Investment[] }>('/api/investments')
    return data.data
  },

  save: async (input: SaveStatementsInput): Promise<void> => {
    await api.post('/api/investments/statements', input)
  },

  remove: async (id: InvestmentId, date: string): Promise<void> => {
    await api.delete(`/api/investments/${id}/statements/${date}`)
  },
}
