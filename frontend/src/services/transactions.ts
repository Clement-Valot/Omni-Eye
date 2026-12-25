// frontend/src/services/transactions.ts
import { api } from './api'
import type { ApiResponse, BudgetTracking, RecurringExpense, Transaction } from '@/types'

export interface TransactionsQuery {
  from?: string
  to?: string
  account?: string
  limit?: number
  offset?: number
}

export interface AssignedCategory {
  category: string | null
  updated: number // opérations du même libellé
}

export const transactionsApi = {
  list: async (query: TransactionsQuery = {}): Promise<ApiResponse<Transaction[]>> => {
    const { data } = await api.get<ApiResponse<Transaction[]>>('/api/transactions', { params: query })
    return data
  },

  categories: async (): Promise<string[]> => {
    const { data } = await api.get<{ data: string[] }>('/api/transactions/categories')
    return data.data
  },

  assignCategory: async (id: string, category: string | null): Promise<AssignedCategory> => {
    const { data } = await api.patch<{ data: AssignedCategory }>(`/api/transactions/${id}/category`, { category })
    return data.data
  },

  recurring: async (): Promise<RecurringExpense[]> => {
    const { data } = await api.get<{ data: RecurringExpense[] }>('/api/transactions/recurring')
    return data.data
  },

  budget: async (mois?: string): Promise<BudgetTracking | null> => {
    const { data } = await api.get<{ data: BudgetTracking | null }>('/api/transactions/budget', { params: { mois } })
    return data.data
  },
}
