// frontend/src/services/stats.ts
import { api } from './api'
import type { BalancePoint, Domain, Streak, TrendBucket, TrendPoint } from '@/types'

export interface TrendsParams {
  from: string
  to: string
  bucket: TrendBucket
  domain?: Domain
}

export type BalancesParams = Omit<TrendsParams, 'domain'>

export const statsApi = {
  // `today` = date locale du client : le serveur ne connaît pas le fuseau.
  streak: async (today: string): Promise<Streak> => {
    const { data } = await api.get<{ data: Streak }>('/api/stats/streak', { params: { today } })
    return data.data
  },

  trends: async (params: TrendsParams): Promise<TrendPoint[]> => {
    const { data } = await api.get<{ data: TrendPoint[] }>('/api/stats/trends', { params })
    return data.data
  },

  balances: async (params: BalancesParams): Promise<BalancePoint[]> => {
    const { data } = await api.get<{ data: BalancePoint[] }>('/api/stats/balances', { params })
    return data.data
  },

  spending: async (params: BalancesParams): Promise<BalancePoint[]> => {
    const { data } = await api.get<{ data: BalancePoint[] }>('/api/stats/spending', { params })
    return data.data
  },
}
