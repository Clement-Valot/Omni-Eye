// frontend/src/hooks/useNotifications.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { INTEGRATIONS } from '@/components/domain/integrationCatalog'
import { notificationsApi } from '@/services/notifications'
import type { Domain, Integration } from '@/types'
import { localIsoDate } from '@/utils/date'
import { dueRoutines, ownTasks } from '@/utils/harada'
import { buildNotifications, tasksByDomain, type AppNotification, type SourceFailure } from '@/utils/notifications'
import { useFinancePlan, useProgramme } from './useAgents'
import { useBankConnections } from './useBankConnections'
import { useChores } from './useChores'
import { useDomainTasks } from './useDomainTasks'
import { useHaradaGrid } from './useHarada'
import { useIntegrations } from './useIntegrations'
import { useInvestments } from './useInvestments'
import { useJournal } from './useJournal'
import { useNutrition } from './useNutrition'
import { usePortfolio } from './usePortfolio'
import { useTodos } from './useTodos'

const readsKey = ['notification-reads'] as const

function toFailure({ provider, accountLabel, lastSyncedAt }: Integration): SourceFailure {
  const source = INTEGRATIONS.find((other) => other.provider === provider)
  return { provider, name: source?.name ?? accountLabel, domain: source?.accents[0] ?? null, lastSyncedAt }
}

export function useNotifications(): {
  notifications: AppNotification[]
  tasks: Partial<Record<Domain, number>>
  isLoading: boolean
  isPartial: boolean // une source n'a pas répondu
} {
  const chores = useChores()
  const todos = useTodos()
  const programme = useProgramme()
  const plan = useFinancePlan()
  const investments = useInvestments()
  const banks = useBankConnections()
  const portfolio = usePortfolio(false)
  const nutrition = useNutrition(false)
  const domainTasks = useDomainTasks()
  const grid = useHaradaGrid()
  const journal = useJournal()
  const integrations = useIntegrations()
  const reads = useQuery({ queryKey: readsKey, queryFn: notificationsApi.readIds })

  const today = localIsoDate()
  const all = buildNotifications(
    {
      chores: chores.data,
      todos: todos.data,
      sessions: programme.sessions,
      actions: plan.actions,
      investments: investments.data,
      banks: banks.data,
      lines: portfolio.data?.lignes,
      nutrition: nutrition.data,
      domainTasks: domainTasks.data && ownTasks(grid.data ?? {}, domainTasks.data),
      routines: grid.data && domainTasks.data && journal.data && dueRoutines(grid.data, { tasks: domainTasks.data, journal: journal.data, today }),
      failures: integrations.data?.filter(({ status }) => status === 'ERROR').map(toFailure),
    },
    today,
  )
  const sources = [chores, todos, programme, plan, investments, banks, portfolio, nutrition, domainTasks, grid, journal, integrations, reads]
  return {
    // Tant que les lectures ne sont pas connues, une information déjà lue réapparaîtrait un instant.
    notifications: all.filter(({ kind, id }) => kind === 'task' || (!reads.isLoading && !reads.data?.includes(id))),
    tasks: tasksByDomain(all),
    isLoading: sources.some(({ isLoading }) => isLoading),
    isPartial: sources.some(({ isError }) => isError),
  }
}

// Retirée aussitôt de la liste ; revient si l'enregistrement échoue.
export function useMarkRead() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: notificationsApi.markRead,
    onMutate: async (ids) => {
      await client.cancelQueries({ queryKey: readsKey })
      client.setQueryData<string[]>(readsKey, (known = []) => [...known, ...ids])
    },
    onSettled: () => client.invalidateQueries({ queryKey: readsKey }),
  })
}
