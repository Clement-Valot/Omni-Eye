// frontend/src/hooks/useAgents.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accessRequest, answerAccessRequest, claudeAccesses, revokeClaudeAccesses } from '@/lib/claude'
import { agentsApi, type AgentId } from '@/services/agents'
import type { AgentAction, FinancePublication, FinishActionInput, FinishedAction, PlannedSession } from '@/types'
import { pendingActions } from '@/utils/agentActions'
import { addDays, localIsoDate } from '@/utils/date'
import { pendingSessions, plannedSessions } from '@/utils/programme'
import { useEntries } from './useEntries'

const accessKey = ['claude-access'] as const

// Publié depuis Claude, donc hors de l'application : relu à chaque retour sur la page.
function usePublication(agent: AgentId) {
  return useQuery({
    queryKey: ['agents', agent],
    queryFn: () => agentsApi.publication(agent),
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}

// Séances du programme encore à faire ; null si Turabdos n'a rien publié.
export function useProgramme(): { sessions: PlannedSession[] | null | undefined; isLoading: boolean; isError: boolean } {
  const publication = usePublication('turabdos')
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

// Publication de Gauthiériche ; actions est null si l'agent n'a rien publié.
export function useFinancePlan(): {
  actions: AgentAction[] | null | undefined
  finished: FinishedAction[]
  plan: FinancePublication | undefined
  isLoading: boolean
  isError: boolean
} {
  const publication = usePublication('gauthieriche')
  const journal = useQuery({
    queryKey: ['agents', 'gauthieriche', 'journal'],
    queryFn: () => agentsApi.journal('gauthieriche'),
  })
  const plan = publication.data?.publication as FinancePublication | undefined
  return {
    actions: publication.data === null ? null : plan && journal.data && pendingActions(plan.actions, journal.data),
    finished: journal.data ?? [],
    plan,
    isLoading: publication.isLoading || journal.isLoading,
    isError: publication.isError || journal.isError,
  }
}

// Clé sous celle de la publication : une nouvelle publication ou une synchro
// bancaire (useBankConnections) relit aussi le suivi.
export function useBudget(enabled: boolean) {
  return useQuery({
    queryKey: ['agents', 'gauthieriche', 'budget'],
    queryFn: agentsApi.budget,
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}

export function useFinishAction(agent: AgentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: FinishActionInput) => agentsApi.finishAction(agent, action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agents', agent, 'journal'] }),
  })
}

export function useReopenAction(agent: AgentId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => agentsApi.reopenAction(agent, id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['agents', agent, 'journal'] }),
  })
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
