// frontend/src/hooks/useTransactions.ts
import { useQuery } from '@tanstack/react-query'
import { transactionsApi, type TransactionsQuery } from '@/services/transactions'

const transactionsKey = (query: TransactionsQuery) => ['transactions', query] as const

export function useTransactions(query: TransactionsQuery = {}) {
  return useQuery({
    queryKey: transactionsKey(query),
    queryFn: () => transactionsApi.list(query),
  })
}
