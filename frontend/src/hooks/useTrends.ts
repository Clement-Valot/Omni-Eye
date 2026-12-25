// frontend/src/hooks/useTrends.ts
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { statsApi, type BalancesParams, type TrendsParams } from '@/services/stats'
import type { BalancePoint, TrendBucket, TrendPoint } from '@/types'

// La granularité voyage avec les points : pendant un changement de plage,
// keepPreviousData affiche encore l'ancienne série, qui doit garder ses
// propres libellés (sinon des semaines étiquetées comme des jours).
export interface Series<T> {
  bucket: TrendBucket
  points: T[]
}

// Préfixe 'entries' : toute mutation d'entrée invalide aussi les courbes.
// keepPreviousData : en changeant de plage, le graphique garde son rendu
// précédent (estompé) au lieu de clignoter vers un squelette.
export function useTrends(params: TrendsParams) {
  return useQuery({
    queryKey: ['entries', 'trends', params],
    queryFn: async (): Promise<Series<TrendPoint>> => ({
      bucket: params.bucket,
      points: await statsApi.trends(params),
    }),
    placeholderData: keepPreviousData,
  })
}

// Dépenses, sous le préfixe 'entries' comme les soldes : une synchro les relit.
export function useSpending(params: BalancesParams) {
  return useQuery({
    queryKey: ['entries', 'spending', params],
    queryFn: async (): Promise<Series<BalancePoint>> => ({
      bucket: params.bucket,
      points: await statsApi.spending(params),
    }),
    placeholderData: keepPreviousData,
  })
}

export function useBalances(params: BalancesParams) {
  return useQuery({
    queryKey: ['entries', 'balances', params],
    queryFn: async (): Promise<Series<BalancePoint>> => ({
      bucket: params.bucket,
      points: await statsApi.balances(params),
    }),
    placeholderData: keepPreviousData,
  })
}
