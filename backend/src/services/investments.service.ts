// backend/src/services/investments.service.ts
//
// Relevés saisis par l'utilisateur. Même dette que les actions : rangés dans
// `integrations.state`, par placement puis par date.
import { INVESTMENT_IDS, INVESTMENTS, investmentReturns, nextStatement, orderStatements, type Investment, type InvestmentId, type StoredStatements } from '../lib/investments'
import { db } from '../lib/prisma'
import type { SaveStatementsDto } from '../types/investment'

export const INVESTMENTS_PROVIDER = 'investments'

export const investmentsService = {
  async list(userId: string, today: string): Promise<Investment[]> {
    const row = await db().integration.findUnique({
      where: { userId_provider: { userId, provider: INVESTMENTS_PROVIDER } },
      select: { state: true },
    })
    const stored = (row?.state as Partial<Record<InvestmentId, StoredStatements>> | null | undefined) ?? {}
    return INVESTMENT_IDS.map((id) => {
      const releves = orderStatements(stored[id] ?? {})
      const last = releves[releves.length - 1]
      return { id, ...INVESTMENTS[id], releves, rendement: investmentReturns(releves, today), prochain: last ? nextStatement(last.date) : null }
    })
  },

  // Un relevé à la même date est remplacé.
  async save(userId: string, { date, releves }: SaveStatementsDto): Promise<void> {
    await db().integration.upsert({
      where: { userId_provider: { userId, provider: INVESTMENTS_PROVIDER } },
      create: { userId, provider: INVESTMENTS_PROVIDER, accountLabel: 'Investissements', encryptedCredentials: '', state: {} },
      update: {},
    })
    const added = Object.fromEntries(Object.entries(releves).flatMap(([id, releve]) => (releve ? [[id, { [date]: releve }]] : [])))
    // Fusionné par la base : deux saisies simultanées ne s'effacent pas.
    await db().$executeRaw`
      UPDATE integrations
      SET state = state || (
        SELECT jsonb_object_agg(e.id, COALESCE(state -> e.id, '{}'::jsonb) || e.added)
        FROM jsonb_each(${JSON.stringify(added)}::jsonb) AS e(id, added)
      )
      WHERE user_id = ${userId} AND provider = ${INVESTMENTS_PROVIDER}`
  },

  async remove(userId: string, id: InvestmentId, date: string): Promise<void> {
    await db().$executeRaw`
      UPDATE integrations SET state = state #- ARRAY[${id}::text, ${date}::text]
      WHERE user_id = ${userId} AND provider = ${INVESTMENTS_PROVIDER}`
  },
}
