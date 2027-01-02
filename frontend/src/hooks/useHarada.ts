// frontend/src/hooks/useHarada.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { haradaApi } from '@/services/harada'
import type { HaradaCell, HaradaGrid } from '@/types/harada'
import { actionKey } from '@/utils/agentActions'
import { localIsoDate } from '@/utils/date'
import { gridStates, type LinkTarget } from '@/utils/harada'
import { DOMAIN_PATHS } from '@/types'
import { useFinancePlan } from './useAgents'
import { useDomainTasks } from './useDomainTasks'
import { useFurnishings } from './useFurnishings'
import { journalKey, useJournal } from './useJournal'
import { useTodos } from './useTodos'

const gridKey = ['harada'] as const

export function useHaradaGrid() {
  return useQuery({ queryKey: gridKey, queryFn: haradaApi.read })
}

// null : case vidée. Affichée sans attendre la relecture.
export function useSaveHaradaCell() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, cell }: { id: string; cell: HaradaCell | null }) => (cell ? haradaApi.save(id, cell) : haradaApi.clear(id)),
    onSuccess: (_, { id, cell }) =>
      client.setQueryData<HaradaGrid>(gridKey, (grid = {}) => {
        const { [id]: _previous, ...others } = grid
        return cell ? { ...others, [id]: cell } : others
      }),
    // Vider une case efface aussi ses réalisations.
    onSettled: () => Promise.all([gridKey, journalKey].map((queryKey) => client.invalidateQueries({ queryKey }))),
  })
}

// Tâches à faire une fois, terminées ou non : ce qu'une action unique peut relier.
function useLinkTargets() {
  const tasks = useDomainTasks()
  const todos = useTodos()
  const furnishings = useFurnishings()
  const plan = useFinancePlan()
  const targets: LinkTarget[] = [
    ...(tasks.data ?? []).map(({ id, nom, domaine, aFaire }) => ({ source: 'action' as const, id, nom, domain: domaine, done: !aFaire, to: DOMAIN_PATHS[domaine] })),
    ...(todos.data ?? []).map(({ id, texte, fait }) => ({ source: 'travaux' as const, id, nom: texte, domain: 'APARTMENT' as const, done: fait, to: '/apartment' })),
    ...(furnishings.data ?? []).map(({ id, nom, achete }) => ({
      source: 'ameublement' as const,
      id,
      nom: `Acheter : ${nom}`,
      domain: 'APARTMENT' as const,
      done: achete,
      to: '/apartment?onglet=ameublement',
    })),
    ...[...(plan.actions ?? []).map((action) => ({ action, done: false })), ...plan.finished.map((action) => ({ action, done: true }))].map(({ action, done }) => ({
      source: 'gauthieriche' as const,
      id: actionKey(action),
      nom: action.titre,
      domain: 'FINANCE' as const,
      done,
      to: '/finance?onglet=actions',
    })),
  ]
  const sources = [tasks, todos, furnishings, plan]
  return { targets, tasks: tasks.data, isLoading: sources.some(({ isLoading }) => isLoading), isPartial: sources.some(({ isError }) => isError) }
}

// Grille, tâches et progression de chaque case.
export function useHarada() {
  const grid = useHaradaGrid()
  const journal = useJournal()
  const links = useLinkTargets()
  const isLoading = grid.isLoading || journal.isLoading || links.isLoading
  return {
    grid: grid.data,
    isError: grid.isError,
    targets: links.targets,
    tasks: links.tasks ?? [],
    journal: journal.data ?? [],
    // null : des tâches arrivent encore, un score serait faux.
    states: isLoading || !grid.data ? null : gridStates(grid.data, { targets: links.targets, tasks: links.tasks ?? [], journal: journal.data ?? [], today: localIsoDate() }),
    isPartial: links.isPartial || journal.isError,
  }
}
