// frontend/src/hooks/useJournal.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { journalApi } from '@/services/journal'
import type { JournalInput } from '@/types/harada'

export const journalKey = ['journal'] as const

export function useJournal() {
  return useQuery({ queryKey: journalKey, queryFn: journalApi.list })
}

// Attend la relecture : une routine cochée deux fois de suite compterait double.
function useJournalMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: journalKey }) })
}

export const useCreateJournalEntry = () => useJournalMutation(journalApi.create)
export const useUpdateJournalEntry = () => useJournalMutation(({ id, entry }: { id: string; entry: JournalInput }) => journalApi.update(id, entry))
export const useRemoveJournalEntry = () => useJournalMutation(journalApi.remove)
