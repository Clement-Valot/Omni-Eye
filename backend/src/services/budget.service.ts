// backend/src/services/budget.service.ts
//
// Dépenses du mois par catégorie. Les catégories sont celles de l'utilisateur
// (transactions.category) ; Gauthiériche peut leur fixer un plafond.
import { fold, INTERNAL_TRANSFER } from '../lib/categories'
import { db } from '../lib/prisma'
import { agentsService } from './agents.service'

export interface BudgetTracking {
  mois: string // "YYYY-MM"
  moisDisponibles: string[] // du plus récent au plus ancien
  devise: string
  categories: Array<{ nom: string; depense: number; plafond?: number }> // par montant décroissant
  nonClasse: number
}

interface Operation {
  amount: number
  currency: string
  category: string | null
}

const cents = (value: number): number => Math.round(value * 100) / 100
const month = (date: Date): string => date.toISOString().slice(0, 7)

// Tolérant : une publication d'avant les catégories de l'utilisateur reste lisible.
export function readCeilings(publication: unknown): Map<string, number> {
  const categories = (publication as { budget?: { categories?: unknown } } | null)?.budget?.categories
  const ceilings = new Map<string, number>()
  if (!Array.isArray(categories)) return ceilings
  for (const { nom, plafondMensuel } of categories) {
    if (typeof nom === 'string' && typeof plafondMensuel === 'number') ceilings.set(fold(nom), plafondMensuel)
  }
  return ceilings
}

export function trackBudget(
  operations: Operation[],
  ceilings: Map<string, number> = new Map(),
): Pick<BudgetTracking, 'devise' | 'categories' | 'nonClasse'> {
  // Pas de conversion de change : seule la devise la plus utilisée est suivie.
  const counts = new Map<string, number>()
  for (const { currency } of operations) counts.set(currency, (counts.get(currency) ?? 0) + 1)
  const devise = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'EUR'

  const spent = new Map<string, number>()
  let unclassified = 0
  for (const { amount, currency, category } of operations) {
    if (currency !== devise || category === INTERNAL_TRANSFER) continue
    // Un remboursement classé réduit sa catégorie ; une rentrée non classée n'est pas une dépense.
    if (category) spent.set(category, (spent.get(category) ?? 0) - amount)
    else if (amount < 0) unclassified -= amount
  }
  return {
    devise,
    categories: [...spent]
      .map(([nom, depense]) => {
        const plafond = ceilings.get(fold(nom))
        return { nom, depense: cents(depense), ...(plafond !== undefined && { plafond }) }
      })
      .sort((a, b) => b.depense - a.depense),
    nonClasse: cents(unclassified),
  }
}

export const budgetService = {
  // Sans mois demandé : le dernier qui a des opérations. null : aucune opération.
  async month(userId: string, today: string, requested?: string): Promise<BudgetTracking | null> {
    const [published, days] = await Promise.all([
      agentsService.publication(userId, 'gauthieriche'),
      db().transaction.findMany({
        where: { userId, date: { lte: new Date(today) } },
        distinct: ['date'],
        select: { date: true },
        orderBy: { date: 'desc' },
      }),
    ])
    const moisDisponibles = [...new Set(days.map(({ date }) => month(date)))]
    const mois = requested ?? moisDisponibles[0]
    if (!mois) return null
    const [year, index] = mois.split('-').map(Number)
    const operations = await db().transaction.findMany({
      where: {
        userId,
        date: { gte: new Date(`${mois}-01`), lt: new Date(Date.UTC(year, index, 1)), lte: new Date(today) },
      },
      select: { amount: true, currency: true, category: true },
    })
    return { mois, moisDisponibles, ...trackBudget(operations, readCeilings(published?.publication)) }
  },
}
