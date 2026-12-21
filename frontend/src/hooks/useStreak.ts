// frontend/src/hooks/useStreak.ts
import { useQuery } from '@tanstack/react-query'
import { statsApi } from '@/services/stats'
import { localIsoDate } from '@/utils/date'

export function useStreak() {
  const today = localIsoDate()
  return useQuery({
    // Préfixe 'entries' : toute création/suppression d'entrée (qui invalide
    // ['entries']) recalcule la série sans couplage explicite entre hooks.
    queryKey: ['entries', 'streak', today],
    queryFn: () => statsApi.streak(today),
  })
}
