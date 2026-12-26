// frontend/src/services/transactions.ts
import { api } from './api'
import type { ApiResponse, BudgetOperation, BudgetTracking, RecurringCalendar, SpendingOperation, Transaction } from '@/types'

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

  saveNote: async (id: string, note: string | null): Promise<void> => {
    await api.patch(`/api/transactions/${id}/note`, { note })
  },

  budgetOperations: async (periode: string): Promise<BudgetOperation[]> => {
    const { data } = await api.get<{ data: BudgetOperation[] }>('/api/transactions/budget/operations', { params: { periode } })
    return data.data
  },

  spending: async (from: string, to: string): Promise<SpendingOperation[]> => {
    const { data } = await api.get<{ data: SpendingOperation[] }>('/api/transactions/spending', { params: { from, to } })
    return data.data
  },

  recurring: async (): Promise<RecurringCalendar> => {
    const { data } = await api.get<{ data: RecurringCalendar }>('/api/transactions/recurring')
    return data.data
  },

  budget: async (periode?: string): Promise<BudgetTracking | null> => {
    const { data } = await api.get<{ data: BudgetTracking | null }>('/api/transactions/budget', { params: { periode } })
    return data.data
  },
}
