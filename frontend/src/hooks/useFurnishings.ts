// frontend/src/hooks/useFurnishings.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { furnishingsApi } from '@/services/furnishings'
import type { FurnishingInput } from '@/types'

const furnishingsKey = ['furnishings'] as const

export function useFurnishings() {
  return useQuery({ queryKey: furnishingsKey, queryFn: furnishingsApi.list })
}

function useFurnishingMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: furnishingsKey }) })
}

export const useSaveFurnishing = () =>
  useFurnishingMutation(({ id, item }: { id?: string; item: FurnishingInput }) => furnishingsApi.save(id, item))
export const useRemoveFurnishing = () => useFurnishingMutation(furnishingsApi.remove)
