// backend/src/services/agents.service.ts
import { AGENTS, type AgentId } from '../agents/registry'
import type { Prisma } from '../generated/prisma/client'
import { db } from '../lib/prisma'

// Dette assumée : la dernière publication d'un agent est rangée dans `state`
// d'une ligne `integrations`, pour éviter une migration tant qu'aucun
// historique n'est demandé. Ces lignes sont écartées de la page Connexions.
export const AGENT_PROVIDER_PREFIX = 'agent_'

export interface AgentPublication {
  publication: unknown
  publishedAt: Date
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

  async clear(userId: string, agent: AgentId): Promise<void> {
    await db().integration.deleteMany({ where: { userId, provider: AGENT_PROVIDER_PREFIX + agent } })
  },
}
