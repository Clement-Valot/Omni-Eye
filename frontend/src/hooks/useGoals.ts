// frontend/src/hooks/useGoals.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { goalsApi, type GoalsQuery } from '@/services/goals'
import type { CreateGoalInput, Goal, UpdateGoalInput } from '@/types'

const GOALS_KEY = ['goals'] as const

export function useGoals(query: GoalsQuery = {}) {
  return useQuery({
    queryKey: [...GOALS_KEY, query],
    queryFn: () => goalsApi.list(query),
  })
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateGoalInput) => goalsApi.create(input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}

// Mise à jour optimiste : la progression et la case « atteint » sont des
// gestes rapides et répétés, l'UI ne doit pas attendre l'aller-retour API.
export function useUpdateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateGoalInput }) =>
      goalsApi.update(id, input),
    onMutate: async ({ id, input }) => {
      await queryClient.cancelQueries({ queryKey: GOALS_KEY })
      const snapshot = queryClient.getQueriesData<{ data: Goal[] }>({ queryKey: GOALS_KEY })
      queryClient.setQueriesData<{ data: Goal[] }>({ queryKey: GOALS_KEY }, (old) =>
        old
          ? { ...old, data: old.data.map((g) => (g.id === id ? { ...g, ...input } as Goal : g)) }
          : old,
      )
      return { snapshot }
    },
    onError: (_err, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data))
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}

export function useDeleteGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => goalsApi.remove(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}
