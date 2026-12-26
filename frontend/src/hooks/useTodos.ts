// frontend/src/hooks/useTodos.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { todosApi } from '@/services/todos'
import type { TodoInput } from '@/types'

const todosKey = ['todos'] as const

export function useTodos() {
  return useQuery({ queryKey: todosKey, queryFn: todosApi.list })
}

function useTodoMutation<T>(mutationFn: (input: T) => Promise<void>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: todosKey }) })
}

export const useSaveTodo = () => useTodoMutation(({ id, todo }: { id?: string; todo: TodoInput }) => todosApi.save(id, todo))
export const useSetTodoDone = () => useTodoMutation(({ id, fait }: { id: string; fait: boolean }) => todosApi.setDone(id, fait))
export const useRemoveTodo = () => useTodoMutation(todosApi.remove)
