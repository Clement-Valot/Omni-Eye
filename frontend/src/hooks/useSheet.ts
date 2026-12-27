// frontend/src/hooks/useSheet.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { sheetApi } from '@/services/sheet'
import type { SheetItemInput } from '@/types'

const sheetKey = ['apartment-sheet'] as const

export function useSheet() {
  return useQuery({ queryKey: sheetKey, queryFn: sheetApi.list })
}

function useSheetMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: sheetKey }) })
}

export const useSaveSheetItem = () => useSheetMutation(({ id, item }: { id?: string; item: SheetItemInput }) => sheetApi.save(id, item))
export const useRemoveSheetItem = () => useSheetMutation(sheetApi.remove)
