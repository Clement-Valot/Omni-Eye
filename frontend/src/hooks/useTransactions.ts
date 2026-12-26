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

// Opérations derrière les camemberts, lues quand une part est ouverte.
export function useBudgetOperations(periode: string, enabled: boolean) {
  return useQuery({
    queryKey: [...transactionsKey, 'budget-operations', periode],
    queryFn: () => transactionsApi.budgetOperations(periode),
    enabled,
  })
}

// Dépenses entre deux jours, une par une.
export function useSpending(from: string, to: string) {
  return useQuery({
    queryKey: [...transactionsKey, 'spending', from, to],
    queryFn: () => transactionsApi.spending(from, to),
    placeholderData: keepPreviousData,
  })
}

export function useSaveNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) => transactionsApi.saveNote(id, note),
    onSuccess: () =>
      Promise.all(
        ['list', 'budget-operations', 'spending'].map((name) => queryClient.invalidateQueries({ queryKey: [...transactionsKey, name] })),
      ),
  })
}

export function useRecurring() {
  return useQuery({ queryKey: [...transactionsKey, 'recurring'], queryFn: transactionsApi.recurring })
}

export function useAssignCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, category }: { id: string; category: string | null }) => transactionsApi.assignCategory(id, category),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transactionsKey }),
  })
}
