// backend/src/services/agents.service.ts
import { randomUUID } from 'node:crypto'
import { AGENTS, type AgentId } from '../agents/registry'
import type { Prisma } from '../generated/prisma/client'
import { db } from '../lib/prisma'
import type { FinishActionDto, FinishedAction } from '../types/agent'

// Dette assumée : la dernière publication d'un agent est rangée dans `state`
// d'une ligne `integrations`, pour éviter une migration tant qu'aucun
// historique n'est demandé. Ces lignes sont écartées de la page Connexions.
export const AGENT_PROVIDER_PREFIX = 'agent_'

// Actions terminées, sur une ligne à part : publier ne doit pas les effacer.
const journalProvider = (agent: AgentId): string => `${AGENT_PROVIDER_PREFIX}${agent}_journal`
const MAX_JOURNAL = 200

export interface AgentPublication {
  publication: unknown
  publishedAt: Date
}

async function saveJournal(userId: string, agent: AgentId, actions: FinishedAction[]): Promise<void> {
  const provider = journalProvider(agent)
  const state = { actions } as unknown as Prisma.InputJsonValue
  await db().integration.upsert({
    where: { userId_provider: { userId, provider } },
    create: { userId, provider, accountLabel: AGENTS[agent].name, encryptedCredentials: '', state },
    update: { state },
  })
}

export const agentsService = {
  // null : l'agent n'a encore rien publié.
  async publication(userId: string, agent: AgentId): Promise<AgentPublication | null> {
    const row = await db().integration.findUnique({
      where: { userId_provider: { userId, provider: AGENT_PROVIDER_PREFIX + agent } },
      select: { state: true, lastSyncedAt: true },
    })
    return row?.state && row.lastSyncedAt ? { publication: row.state, publishedAt: row.lastSyncedAt } : null
  },

  // Remplace la publication entière : deux appels simultanés ne peuvent pas
  // laisser un mélange des deux.
  async publish(userId: string, agent: AgentId, publication: object): Promise<void> {
    const provider = AGENT_PROVIDER_PREFIX + agent
    const data = { state: publication as Prisma.InputJsonValue, lastSyncedAt: new Date() }
    await db().integration.upsert({
      where: { userId_provider: { userId, provider } },
      create: { userId, provider, accountLabel: AGENTS[agent].name, encryptedCredentials: '', ...data },
      update: data,
    })
  },

  // De la plus récente à la plus ancienne.
  async journal(userId: string, agent: AgentId): Promise<FinishedAction[]> {
    const row = await db().integration.findUnique({
      where: { userId_provider: { userId, provider: journalProvider(agent) } },
      select: { state: true },
    })
    return (row?.state as { actions: FinishedAction[] } | null | undefined)?.actions ?? []
  },

  async finishAction(userId: string, agent: AgentId, action: FinishActionDto): Promise<void> {
    const others = (await agentsService.journal(userId, agent)).filter(
      (done) => done.titre !== action.titre || done.echeance !== action.echeance,
    )
    await saveJournal(userId, agent, [{ id: randomUUID(), ...action }, ...others].slice(0, MAX_JOURNAL))
  },

  async reopenAction(userId: string, agent: AgentId, id: string): Promise<void> {
    const journal = await agentsService.journal(userId, agent)
    await saveJournal(userId, agent, journal.filter((done) => done.id !== id))
  },
}
