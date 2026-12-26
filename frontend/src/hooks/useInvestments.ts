// frontend/src/hooks/useInvestments.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { investmentsApi } from '@/services/investments'
import type { InvestmentId } from '@/types'

const investmentsKey = ['investments'] as const

export function useInvestments() {
  return useQuery({ queryKey: investmentsKey, queryFn: investmentsApi.list })
}

export function useSaveStatements() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: investmentsApi.save,
    onSuccess: () => client.invalidateQueries({ queryKey: investmentsKey }),
  })
}

export function useRemoveStatement() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, date }: { id: InvestmentId; date: string }) => investmentsApi.remove(id, date),
    onSuccess: () => client.invalidateQueries({ queryKey: investmentsKey }),
  })
}
