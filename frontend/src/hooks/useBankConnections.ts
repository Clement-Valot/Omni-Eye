// frontend/src/hooks/useBankConnections.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bankConnectionsApi,
  type StartAuthorizationInput,
} from '@/services/bankConnections'

const bankConnectionsKey = ['bank-connections'] as const

export function useAspsps(country: string) {
  return useQuery({
    queryKey: ['aspsps', country] as const,
    queryFn: () => bankConnectionsApi.listAspsps(country),
    // La liste des banques ne bouge pas d'une session à l'autre — inutile de
    // la refetch à chaque focus de fenêtre comme les entries.
    staleTime: 60 * 60 * 1000,
  })
}

export function useBankConnections() {
  return useQuery({
    queryKey: bankConnectionsKey,
    queryFn: () => bankConnectionsApi.list(),
  })
}

export function useAuthorizeBankConnection() {
  return useMutation({
    mutationFn: (input: StartAuthorizationInput) => bankConnectionsApi.authorize(input),
  })
}

export function useSyncBankConnection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => bankConnectionsApi.sync(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankConnectionsKey })
      // La sync crée des Entry FINANCE (soldes) et des Transaction (paiements)
      // — invalider les deux pour que FinancePage reflète immédiatement les
      // nouvelles données.
      void queryClient.invalidateQueries({ queryKey: ['entries'] })
      void queryClient.invalidateQueries({ queryKey: ['transactions'] })
      void queryClient.invalidateQueries({ queryKey: ['agents', 'gauthieriche'] })
    },
    // Bug corrigé le 2026-08-23 : sans ce onError, une synchro qui échoue
    // (le backend passe la connexion en status ERROR + lastError) ne
    // rafraîchissait jamais la liste des connexions côté front — le badge
    // restait "Actif" et lastError ne s'affichait jamais, donnant
    // l'impression trompeuse que rien ne s'était passé.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: bankConnectionsKey })
    },
  })
}

export function useRemoveBankConnection() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => bankConnectionsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bankConnectionsKey })
    },
  })
}
