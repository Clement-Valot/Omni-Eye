// frontend/src/services/transactions.ts
import { api } from './api'
import type { ApiResponse, Transaction } from '@/types'

export interface TransactionsQuery {
  from?: string
  to?: string
  account?: string
  limit?: number
  offset?: number
}

export const transactionsApi = {
  list: async (query: TransactionsQuery = {}): Promise<ApiResponse<Transaction[]>> => {
    const { data } = await api.get<ApiResponse<Transaction[]>>('/api/transactions', { params: query })
    return data
  },
}
