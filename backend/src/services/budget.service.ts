// backend/src/services/budget.service.ts
//
// Dépenses du mois par catégorie, revenus par source et dépenses mensuelles. Les catégories sont celles de l'utilisateur
// (transactions.category) ; Gauthiériche peut leur fixer un plafond.
import { counterparty, fold, INTERNAL_TRANSFER, isRefund, labelKey } from '../lib/categories'
import { recurringExpenses, type RecurringExpense } from '../lib/recurring'
import { agentsService } from './agents.service'
import { categoriesService } from './categories.service'

export interface BudgetTracking {
  mois: string // "YYYY-MM"
  moisDisponibles: string[] // du plus récent au plus ancien
  devise: string
  categories: Array<{ nom: string; depense: number; plafond?: number }> // par montant décroissant
  nonClasse: number
  revenus: Array<{ nom: string; montant: number }> // par source, montant décroissant
}

interface Operation {
  amount: number
  currency: string
  category: string | null
  description: string | null
}

const cents = (value: number): number => Math.round(value * 100) / 100
const day = (date: Date): string => date.toISOString().slice(0, 10)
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
): Pick<BudgetTracking, 'devise' | 'categories' | 'nonClasse' | 'revenus'> {
  // Pas de conversion de change : seule la devise la plus utilisée est suivie.
  const counts = new Map<string, number>()
  for (const { currency } of operations) counts.set(currency, (counts.get(currency) ?? 0) + 1)
  const devise = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'EUR'

  const spent = new Map<string, number>()
  let unclassified = 0
  const income = new Map<string, { nom: string; montant: number }>()
  for (const { amount, currency, category, description } of operations) {
    if (currency !== devise || category === INTERNAL_TRANSFER) continue
    // Un remboursement réduit les dépenses : ce n'est pas un revenu.
    if (category) spent.set(category, (spent.get(category) ?? 0) - amount)
    else if (amount < 0 || isRefund(description)) unclassified -= amount
    else {
      const key = labelKey(description) ?? ''
      const source = income.get(key) ?? { nom: counterparty(description), montant: 0 }
      source.montant += amount
      income.set(key, source)
    }
  }
  return {
    devise,
    categories: [...spent]
      .map(([nom, depense]) => {
        const plafond = ceilings.get(fold(nom))
        return { nom, depense: cents(depense), ...(plafond !== undefined && { plafond }) }
      })
      .sort((a, b) => b.depense - a.depense),
    nonClasse: Math.max(0, cents(unclassified)),
    revenus: [...income.values()]
      .map(({ nom, montant }) => ({ nom, montant: cents(montant) }))
      .sort((a, b) => b.montant - a.montant),
  }
}

export const budgetService = {
  // Sans mois demandé : le dernier qui a des opérations. null : aucune opération.
  async month(userId: string, today: string, requested?: string): Promise<BudgetTracking | null> {
    const [published, all] = await Promise.all([
      agentsService.publication(userId, 'gauthieriche'),
      categoriesService.operations(userId),
    ])
    const operations = all.filter(({ date }) => day(date) <= today)
    const moisDisponibles = [...new Set(operations.map(({ date }) => month(date)))]
    const mois = requested ?? moisDisponibles[0]
    if (!mois) return null
    return {
      mois,
      moisDisponibles,
      ...trackBudget(
        operations.filter(({ date }) => month(date) === mois),
        readCeilings(published?.publication),
      ),
    }
  },

  async recurring(userId: string, today: string): Promise<RecurringExpense[]> {
    return recurringExpenses(await categoriesService.operations(userId), today)
  },
}
