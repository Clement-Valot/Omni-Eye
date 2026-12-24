// frontend/src/hooks/useEntries.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { entriesApi, type EntriesQuery } from '@/services/entries'
import type { CreateEntryInput, Entry, UpdateEntryInput } from '@/types'

const entriesKey = (query: EntriesQuery) => ['entries', query] as const

export function useEntries(query: EntriesQuery = {}, { enabled = true } = {}) {
  return useQuery({
    enabled,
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

// Un formulaire de domaine sert à la fois à la création et à l'édition :
// avec `entry`, l'enregistrement remplace date, metrics et notes de l'entrée
// (le domaine n'est jamais modifiable).
export function useSaveEntry(entry?: Entry) {
  const create = useCreateEntry()
  const update = useUpdateEntry()

  return {
    isEditing: entry !== undefined,
    isPending: create.isPending || update.isPending,
    save: async (input: CreateEntryInput): Promise<void> => {
      if (entry) {
        await update.mutateAsync({
          id: entry.id,
          input: { date: input.date, metrics: input.metrics, notes: input.notes ?? null },
        })
      } else {
        await create.mutateAsync(input)
      }
    },
  }
}
