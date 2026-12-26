// frontend/src/hooks/useChores.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { choresApi } from '@/services/chores'
import type { ChoreInput } from '@/types'

const choresKey = ['chores'] as const

export function useChores() {
  return useQuery({ queryKey: choresKey, queryFn: choresApi.list })
}

function useChoreMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: choresKey }) })
}

export const useSaveChore = () => useChoreMutation(({ id, chore }: { id?: string; chore: ChoreInput }) => choresApi.save(id, chore))
export const useCompleteChore = () => useChoreMutation(choresApi.complete)
export const useRemoveChore = () => useChoreMutation(choresApi.remove)
