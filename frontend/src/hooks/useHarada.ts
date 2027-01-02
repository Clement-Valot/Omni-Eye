// frontend/src/hooks/useHarada.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { haradaApi } from '@/services/harada'
import type { HaradaCell, HaradaGrid } from '@/types/harada'
import { actionKey } from '@/utils/agentActions'
import { addDays, localIsoDate } from '@/utils/date'
import { routineProgress, type LinkTarget } from '@/utils/harada'
import { groceryLines, mondayOf } from '@/utils/nutrition'
import { DOMAIN_PATHS } from '@/types'
import { useFinancePlan, useProgramme } from './useAgents'
import { useChores } from './useChores'
import { useDomainTasks } from './useDomainTasks'
import { useFurnishings } from './useFurnishings'
import { useInvestments } from './useInvestments'
import { useNutrition } from './useNutrition'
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
    onSettled: () => client.invalidateQueries({ queryKey: gridKey }),
  })
}

// Toutes les tâches des domaines, faites ou non : ce qu'une case peut relier.
export function useLinkTargets(): { targets: LinkTarget[]; isLoading: boolean; isPartial: boolean } {
  const today = localIsoDate()
  const tasks = useDomainTasks()
  const chores = useChores()
  const todos = useTodos()
  const furnishings = useFurnishings()
  const plan = useFinancePlan()
  const investments = useInvestments()
  const programme = useProgramme()
  const nutrition = useNutrition(false)

  const unique = (fait: boolean) => ({ mode: 'unique' as const, progress: fait ? 1 : 0 })
  const routine = (progress: number) => ({ mode: 'routine' as const, progress })
  const targets: LinkTarget[] = [
    ...(tasks.data ?? []).map(({ id, nom, domaine, frequence, derniere, prochaine }) => ({
      source: 'action' as const,
      id,
      nom,
      domain: domaine,
      to: DOMAIN_PATHS[domaine],
      ...(frequence ? routine(routineProgress({ ...frequence, derniere, prochaine }, today)) : unique(derniere !== null)),
    })),
    // « Au besoin » : sans échéance, donc rien à mesurer.
    ...(chores.data ?? []).flatMap(({ id, nom, nombre, unite, derniere, prochaine }) =>
      unite === 'besoin'
        ? []
        : [{ source: 'menage' as const, id, nom, domain: 'APARTMENT' as const, to: '/apartment', ...routine(routineProgress({ nombre, unite, derniere, prochaine }, today)) }],
    ),
    ...(todos.data ?? []).map(({ id, texte, fait }) => ({ source: 'travaux' as const, id, nom: texte, domain: 'APARTMENT' as const, to: '/apartment', ...unique(fait) })),
    ...(furnishings.data ?? []).map(({ id, nom, achete }) => ({
      source: 'ameublement' as const,
      id,
      nom: `Acheter : ${nom}`,
      domain: 'APARTMENT' as const,
      to: '/apartment?onglet=ameublement',
      ...unique(achete),
    })),
    ...[...(plan.actions ?? []).map((action) => ({ action, fait: false })), ...plan.finished.map((action) => ({ action, fait: true }))].map(({ action, fait }) => ({
      source: 'gauthieriche' as const,
      id: actionKey(action),
      nom: action.titre,
      domain: 'FINANCE' as const,
      to: '/finance?onglet=actions',
      ...unique(fait),
    })),
    ...(investments.data ?? []).map(({ id, nom, prochain }) => ({
      source: 'releve' as const,
      id,
      nom: `Relevé mensuel ${nom}`,
      domain: 'FINANCE' as const,
      to: '/finance?onglet=placements',
      ...routine(routineProgress({ derniere: prochain, prochaine: prochain, nombre: 1, unite: 'mois' }, today)),
    })),
  ]
  if (programme.adherence !== null) {
    targets.push({ source: 'seances', id: 'programme', nom: 'Séances du programme de Turabdos', domain: 'SPORT', to: '/sport', ...routine(programme.adherence) })
  }
  const lines = nutrition.data ? groceryLines(nutrition.data, mondayOf(addDays(today, 2)), today) : []
  if (lines.length > 0) {
    const taken = lines.filter(({ pris }) => pris).length
    targets.push({ source: 'courses', id: 'semaine', nom: 'Courses de la semaine', domain: 'NUTRITION', to: '/nutrition?onglet=courses', ...routine(taken / lines.length) })
  }

  const sources = [tasks, chores, todos, furnishings, plan, investments, programme, nutrition]
  return { targets, isLoading: sources.some(({ isLoading }) => isLoading), isPartial: sources.some(({ isError }) => isError) }
}
