import type { CalendarEvent } from '@/utils/ics'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { integrationsApi, type ConnectIntegrationInput } from '@/services/integrations'
import type { IntegrationProvider } from '@/types'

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

export function useConnectIntegration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ConnectIntegrationInput) => integrationsApi.connect(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: integrationsKey }),
  })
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

export function useRemoveIntegration() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (provider: IntegrationProvider) => integrationsApi.remove(provider),
    onSettled: () => queryClient.invalidateQueries({ queryKey: integrationsKey }),
  })
}
