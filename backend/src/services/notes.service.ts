// backend/src/services/notes.service.ts
//
// Commentaires de l'utilisateur sur ses opérations bancaires. Même dette que
// les agents : rangés dans `integrations.state`, par identifiant d'opération.
import { db } from '../lib/prisma'

export const NOTES_PROVIDER = 'transaction_notes'

export const notesService = {
  async all(userId: string): Promise<Record<string, string>> {
    const row = await db().integration.findUnique({
      where: { userId_provider: { userId, provider: NOTES_PROVIDER } },
      select: { state: true },
    })
    return (row?.state as Record<string, string> | null | undefined) ?? {}
  },

  // null efface. false si l'opération n'existe pas.
  async save(userId: string, id: string, note: string | null): Promise<boolean> {
    if ((await db().transaction.count({ where: { id, userId } })) === 0) return false
    await db().integration.upsert({
      where: { userId_provider: { userId, provider: NOTES_PROVIDER } },
      create: { userId, provider: NOTES_PROVIDER, accountLabel: 'Commentaires', encryptedCredentials: '', state: {} },
      update: {},
    })
    // Modifié par la base et non relu puis réécrit : deux commentaires
    // enregistrés en même temps ne s'effacent pas.
    if (note === null) {
      await db().$executeRaw`UPDATE integrations SET state = state - ${id}::text WHERE user_id = ${userId} AND provider = ${NOTES_PROVIDER}`
    } else {
      await db().$executeRaw`UPDATE integrations SET state = state || jsonb_build_object(${id}::text, ${note}::text) WHERE user_id = ${userId} AND provider = ${NOTES_PROVIDER}`
    }
    return true
  },
}
