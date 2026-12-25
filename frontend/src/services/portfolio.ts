// frontend/src/services/portfolio.ts
import { api } from './api'
import type { Portfolio, Position } from '@/types'

export const portfolioApi = {
  get: async (): Promise<Portfolio> => {
    const { data } = await api.get<{ data: Portfolio }>('/api/portfolio')
    return data.data
  },

  save: async (positions: Position[]): Promise<void> => {
    await api.put('/api/portfolio', { positions })
  },
}
