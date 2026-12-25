// frontend/src/hooks/useTransactions.ts
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { transactionsApi, type TransactionsQuery } from '@/services/transactions'

// Préfixe commun : une synchro bancaire ou un classement relit tout.
const transactionsKey = ['transactions'] as const

export function useTransactions(query: TransactionsQuery = {}) {
  return useQuery({
    queryKey: [...transactionsKey, 'list', query],
    queryFn: () => transactionsApi.list(query),
  })
}

export function useCategories() {
  return useQuery({ queryKey: [...transactionsKey, 'categories'], queryFn: transactionsApi.categories })
}

// Sans période : le dernier mois qui a des opérations.
export function useBudget(periode?: string) {
  return useQuery({
    queryKey: [...transactionsKey, 'budget', periode ?? 'latest'],
    queryFn: () => transactionsApi.budget(periode),
    placeholderData: keepPreviousData,
  })
}

export function useRecurring() {
  return useQuery({ queryKey: [...transactionsKey, 'recurring'], queryFn: transactionsApi.recurring })
}

export function useAssignCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, category }: { id: string; category: string | null }) => transactionsApi.assignCategory(id, category),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: transactionsKey }),
        // Un virement interne sort des dépenses quotidiennes.
        queryClient.invalidateQueries({ queryKey: ['entries', 'spending'] }),
      ]),
  })
}
