// frontend/src/hooks/usePortfolio.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { portfolioApi } from '@/services/portfolio'

const portfolioKey = ['portfolio'] as const
const REFRESH_MS = 5 * 60_000 // rythme auquel le serveur redemande les cours

// `live` : cours suivis en continu, pour la page qui les affiche.
export function usePortfolio(live = true) {
  return useQuery({
    queryKey: portfolioKey,
    queryFn: portfolioApi.get,
    staleTime: live ? 60_000 : REFRESH_MS,
    refetchInterval: live && REFRESH_MS,
    refetchOnWindowFocus: true,
  })
}

export function useSavePortfolio() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: portfolioApi.save,
    onSuccess: () => client.invalidateQueries({ queryKey: portfolioKey }),
  })
}
