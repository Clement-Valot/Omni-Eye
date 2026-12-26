import type { CalendarEvent } from '@/utils/ics'
import type { ParsedImport } from '@/utils/imports'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { integrationsApi, type ConnectIntegrationInput } from '@/services/integrations'
import type { FileProvider, IntegrationProvider, IntegrationSyncResult } from '@/types'

const integrationsKey = ['integrations'] as const
// Sous-clé : connecter, synchroniser ou déconnecter recharge aussi l'agenda.
const agendaKey = [...integrationsKey, 'agenda'] as const

export function useIntegrations() {
  return useQuery({ queryKey: integrationsKey, queryFn: integrationsApi.list })
}

export function useAgenda() {
  return useQuery({
    queryKey: agendaKey,
    queryFn: async () => {
      const { connected, calendars } = await integrationsApi.agenda()
      if (!connected) return { connected, names: [], eventsBetween: () => [] }
      // Analyseur chargé seulement par ceux qui ont connecté un agenda.
      const ics = await import('@/utils/ics')
      const parsed = ics.parseCalendars(calendars)
      return {
        connected,
        names: parsed.map((calendar) => calendar.name),
        eventsBetween: (from: Date, to: Date): CalendarEvent[] => ics.eventsBetween(parsed, from, to),
      }
    },
    staleTime: 5 * 60_000,
  })
}

export function useWatchLibrary() {
  return useQuery({ queryKey: [...integrationsKey, 'watch-library'], queryFn: integrationsApi.watchLibrary })
}

// null : Notion pas encore connecté.
export function useTodoList() {
  return useQuery({ queryKey: [...integrationsKey, 'todo'], queryFn: integrationsApi.todoList, staleTime: 60_000 })
}

export function useConnectIntegration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ConnectIntegrationInput) => integrationsApi.connect(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: integrationsKey }),
  })
}

export function useAuthorizeIntegration() {
  return useMutation({ mutationFn: (input: ConnectIntegrationInput) => integrationsApi.authorize(input) })
}

export function useSyncIntegration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (provider: IntegrationProvider) => integrationsApi.sync(provider),
    // onSettled : un échec change aussi le statut affiché, et a pu écrire une
    // partie des entrées.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: integrationsKey })
      void queryClient.invalidateQueries({ queryKey: ['entries'] })
    },
  })
}

// Lit l'export dans le navigateur, sans rien envoyer.
export function useReadExport(provider: FileProvider) {
  return useMutation({
    // Lecteur de zip chargé seulement ici.
    mutationFn: async (files: File[]) => (await import('@/utils/imports')).readExport(provider, files),
  })
}

const IMPORT_BATCH = 500

export function useImportFile(provider: FileProvider) {
  const queryClient = useQueryClient()
  return useMutation({
    // Par lots : des années d'historique dépassent la taille d'une requête.
    // Relancer après une coupure ne crée pas de doublon.
    mutationFn: async ({ items, library }: ParsedImport): Promise<IntegrationSyncResult> => {
      const total: IntegrationSyncResult = { created: 0, updated: 0 }
      // Un envoi au moins : la bibliothèque peut n'avoir aucun visionnage daté.
      for (let i = 0; i === 0 || i < items.length; i += IMPORT_BATCH) {
        const { created, updated } = await integrationsApi.importFile(provider, {
          items: items.slice(i, i + IMPORT_BATCH),
          ...(library && { library }),
        })
        total.created += created
        total.updated += updated
      }
      return total
    },
    onSettled: () => queryClient.invalidateQueries(),
  })
}

export function useRemoveIntegration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (provider: IntegrationProvider) => integrationsApi.remove(provider),
    // Tout : annuler un import supprime aussi ses entrées.
    onSettled: () => queryClient.invalidateQueries(),
  })
}
