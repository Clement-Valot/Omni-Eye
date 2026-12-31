// frontend/src/hooks/useNotifications.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { INTEGRATIONS } from '@/components/domain/integrationCatalog'
import { notificationsApi } from '@/services/notifications'
import type { Domain, Integration } from '@/types'
import { localIsoDate } from '@/utils/date'
import { buildNotifications, tasksByDomain, type AppNotification, type SourceFailure } from '@/utils/notifications'
import { useFinancePlan, useProgramme } from './useAgents'
import { useBankConnections } from './useBankConnections'
import { useChores } from './useChores'
import { useGoals } from './useGoals'
import { useIntegrations } from './useIntegrations'
import { useInvestments } from './useInvestments'
import { useNutrition } from './useNutrition'
import { usePortfolio } from './usePortfolio'
import { useTodos } from './useTodos'

const readsKey = ['notification-reads'] as const

function toFailure({ provider, accountLabel, lastSyncedAt }: Integration): SourceFailure {
  const source = INTEGRATIONS.find((other) => other.provider === provider)
  const domain = source?.accents.find((accent): accent is Domain => accent !== 'GOALS') ?? null
  return { provider, name: source?.name ?? accountLabel, domain, lastSyncedAt }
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
  const goals = useGoals({ status: 'active' })
  const integrations = useIntegrations()
  const reads = useQuery({ queryKey: readsKey, queryFn: notificationsApi.readIds })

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
      goals: goals.data?.data,
      failures: integrations.data?.filter(({ status }) => status === 'ERROR').map(toFailure),
    },
    localIsoDate(),
  )
  const sources = [chores, todos, programme, plan, investments, banks, portfolio, nutrition, goals, integrations, reads]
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
