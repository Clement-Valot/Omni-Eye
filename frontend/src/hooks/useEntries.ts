// frontend/src/hooks/useEntries.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { entriesApi, type EntriesQuery } from '@/services/entries'
import type { CreateEntryInput, UpdateEntryInput } from '@/types'

const entriesKey = (query: EntriesQuery) => ['entries', query] as const

export function useEntries(query: EntriesQuery = {}) {
  return useQuery({
    queryKey: entriesKey(query),
    queryFn: () => entriesApi.list(query),
  })
}

export function useCreateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateEntryInput) => entriesApi.create(input),
    onSuccess: () => {
      // Invalidation large (toute clé préfixée 'entries') : suffisant tant que
      // le volume d'entrées reste faible. À affiner par domaine si besoin.
      void queryClient.invalidateQueries({ queryKey: ['entries'] })
    },
  })
}

export function useUpdateEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateEntryInput }) =>
      entriesApi.update(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['entries'] })
    },
  })
}

export function useDeleteEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => entriesApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['entries'] })
    },
  })
}
