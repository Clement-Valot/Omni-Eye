// frontend/src/hooks/useAgents.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accessRequest, answerAccessRequest, claudeAccesses, revokeClaudeAccesses } from '@/lib/claude'
import { agentsApi } from '@/services/agents'

const turabdosKey = ['agents', 'turabdos'] as const
const accessKey = ['claude-access'] as const

export function useTurabdos() {
  // Publié depuis Claude, donc hors de l'application : relu à chaque retour sur la page.
  return useQuery({ queryKey: turabdosKey, queryFn: agentsApi.turabdos, staleTime: 0, refetchOnWindowFocus: true })
}

export function useClearTurabdos() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: agentsApi.clearTurabdos,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: turabdosKey }),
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
