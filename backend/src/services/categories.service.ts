// backend/src/services/categories.service.ts
import { DEFAULT_CATEGORIES, fold, INTERNAL_TRANSFER, labelKey, suggestCategories } from '../lib/categories'
import { db } from '../lib/prisma'

export const categoriesService = {
  // Catégories proposées, puis celles créées par l'utilisateur : une catégorie
  // existe tant qu'une opération la porte.
  async list(userId: string): Promise<string[]> {
    const used = await db().transaction.findMany({
      where: { userId, category: { not: null } },
      distinct: ['category'],
      select: { category: true },
    })
    const known = new Set<string>([...DEFAULT_CATEGORIES, INTERNAL_TRANSFER])
    const created = used.map((row) => row.category!).filter((name) => !known.has(name))
    return [...DEFAULT_CATEGORIES, ...created.sort((a, b) => a.localeCompare(b, 'fr'))]
  },

  // Classe les opérations dont le libellé est déjà connu, et les virements internes.
  async applyKnown(userId: string): Promise<void> {
    const operations = await db().transaction.findMany({ where: { userId }, orderBy: { date: 'desc' } })
    for (const [category, ids] of suggestCategories(operations)) {
      await db().transaction.updateMany({ where: { userId, id: { in: ids }, category: null }, data: { category } })
    }
  },

  // Range l'opération et toutes celles du même libellé. null si l'opération n'existe pas.
  async assign(userId: string, id: string, requested: string | null): Promise<{ category: string | null; updated: number } | null> {
    const operations = await db().transaction.findMany({ where: { userId }, select: { id: true, description: true } })
    const target = operations.find((operation) => operation.id === id)
    if (!target) return null

    // « courses » rejoint « Courses » au lieu de créer un doublon.
    const names = [...(await categoriesService.list(userId)), INTERNAL_TRANSFER]
    const category = requested && (names.find((name) => fold(name) === fold(requested)) ?? requested)
    const key = labelKey(target.description)
    const ids = key === null ? [id] : operations.filter(({ description }) => labelKey(description) === key).map((op) => op.id)
    const { count } = await db().transaction.updateMany({ where: { userId, id: { in: ids } }, data: { category } })
    if (category) await categoriesService.applyKnown(userId)
    return { category, updated: count }
  },
}
