// backend/src/services/keyedState.ts
//
// Petites listes de l'utilisateur rangées dans `integrations.state`, une clé
// par élément (dette assumée : ADR 009). Chaque écriture est une fusion faite
// par la base : deux modifications simultanées ne s'effacent pas.
import { randomUUID } from 'node:crypto'
import { db } from '../lib/prisma'

export function keyedState<T extends object>(provider: string, accountLabel: string) {
  return {
    async read(userId: string): Promise<Record<string, T>> {
      const row = await db().integration.findUnique({
        where: { userId_provider: { userId, provider } },
        select: { state: true },
      })
      return (row?.state as unknown as Record<string, T> | null | undefined) ?? {}
    },

    // Ajoute ou remplace des éléments entiers, clé par clé.
    async merge(userId: string, items: Record<string, T>): Promise<void> {
      await db().integration.createMany({
        data: [{ userId, provider, accountLabel, encryptedCredentials: '', state: {} }],
        skipDuplicates: true, // deux premiers ajouts simultanés
      })
      await db().$executeRaw`
        UPDATE integrations SET state = state || ${JSON.stringify(items)}::jsonb
        WHERE user_id = ${userId} AND provider = ${provider}`
    },

    add(userId: string, item: T): Promise<void> {
      return this.merge(userId, { [randomUUID()]: item })
    },

    // false : élément supprimé entre-temps.
    async patch(userId: string, id: string, changes: Partial<T>): Promise<boolean> {
      const updated = await db().$executeRaw`
        UPDATE integrations
        SET state = jsonb_set(state, ARRAY[${id}::text], (state -> ${id}::text) || ${JSON.stringify(changes)}::jsonb)
        WHERE user_id = ${userId} AND provider = ${provider} AND state -> ${id}::text IS NOT NULL`
      return updated > 0
    },

    async remove(userId: string, ...ids: string[]): Promise<void> {
      await db().$executeRaw`
        UPDATE integrations SET state = state - ${ids}::text[]
        WHERE user_id = ${userId} AND provider = ${provider}`
    },
  }
}
