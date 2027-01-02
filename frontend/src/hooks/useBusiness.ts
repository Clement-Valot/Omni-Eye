// frontend/src/hooks/useBusiness.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { businessApi } from '@/services/business'
import type { BusinessNoteInput } from '@/types/business'

const businessKey = ['business'] as const

export function useBusinessNotes() {
  return useQuery({ queryKey: businessKey, queryFn: businessApi.list })
}

function useBusinessMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: businessKey }) })
}

export const useSaveBusinessNote = () => useBusinessMutation(({ id, note }: { id?: string; note: BusinessNoteInput }) => businessApi.save(id, note))
export const useRemoveBusinessNote = () => useBusinessMutation(businessApi.remove)
