// frontend/src/hooks/useDomainTasks.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { domainTasksApi } from '@/services/harada'
import type { DomainTaskInput } from '@/types/harada'

const tasksKey = ['domain-tasks'] as const

export function useDomainTasks() {
  return useQuery({ queryKey: tasksKey, queryFn: domainTasksApi.list })
}

function useTaskMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: tasksKey }) })
}

export const useCreateDomainTask = () => useTaskMutation(domainTasksApi.create)
export const useUpdateDomainTask = () => useTaskMutation(({ id, task }: { id: string; task: DomainTaskInput }) => domainTasksApi.update(id, task))
export const useSetDomainTaskDone = () => useTaskMutation(({ id, derniere }: { id: string; derniere: string | null }) => domainTasksApi.setDone(id, derniere))
export const useRemoveDomainTask = () => useTaskMutation(domainTasksApi.remove)
