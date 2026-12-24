// frontend/src/hooks/useAgents.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accessRequest, answerAccessRequest, claudeAccesses, revokeClaudeAccesses } from '@/lib/claude'
import { agentsApi } from '@/services/agents'
import type { PlannedSession } from '@/types'
import { addDays, localIsoDate } from '@/utils/date'
import { pendingSessions, plannedSessions } from '@/utils/programme'
import { useEntries } from './useEntries'

const accessKey = ['claude-access'] as const

// Séances du programme encore à faire ; null si Turabdos n'a rien publié.
export function useProgramme(): { sessions: PlannedSession[] | null | undefined; isLoading: boolean; isError: boolean } {
  // Publié depuis Claude, donc hors de l'application : relu à chaque retour sur la page.
  const publication = useQuery({
    queryKey: ['agents', 'turabdos'],
    queryFn: agentsApi.turabdos,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
  const planned = publication.data ? plannedSessions(publication.data.publication) : []
  // Une séance peut être faite en avance ou en retard sur sa date.
  const first = planned.length > 0 ? [localIsoDate(), ...planned.map((session) => session.date)].sort()[0] : undefined
  const entries = useEntries(
    { domain: 'SPORT', from: first && addDays(first, -14), limit: 500 },
    { enabled: first !== undefined },
  )
  if (publication.data === null) return { sessions: null, isLoading: false, isError: false }
  return {
    sessions: entries.data && pendingSessions(planned, entries.data.data, localIsoDate()),
    isLoading: publication.isLoading || entries.isLoading,
    isError: publication.isError || entries.isError,
  }
}

export function useClaudeAccesses() {
  return useQuery({ queryKey: accessKey, queryFn: claudeAccesses, retry: false, staleTime: 0 })
}

export function useRevokeClaude() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: revokeClaudeAccesses,
    onSettled: () => queryClient.invalidateQueries({ queryKey: accessKey }),
  })
}

export function useAccessRequest(authorizationId: string) {
  return useQuery({
    queryKey: ['access-request', authorizationId],
    queryFn: () => accessRequest(authorizationId),
    enabled: authorizationId !== '',
    retry: false,
    staleTime: Infinity,
  })
}

export function useAnswerAccessRequest(authorizationId: string) {
  return useMutation({
    mutationFn: (approved: boolean) => answerAccessRequest(authorizationId, approved),
    onSuccess: (url) => window.location.assign(url),
  })
}
