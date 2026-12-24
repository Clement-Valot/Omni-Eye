// backend/src/services/budget.service.ts
//
// Dépenses réelles face au budget publié par Gauthiériche. L'agent fixe les
// plafonds et les mots-clés ; les montants viennent toujours des opérations.
import { type BudgetPlan, GauthierichePublication } from '../agents/registry'
import { agentsService } from './agents.service'
import { transactionsService } from './transactions.service'

export interface BudgetTracking {
  mois: string // "YYYY-MM", dernier mois qui a des opérations
  devise: string
  categories: Array<{ nom: string; plafond: number; depense: number }>
  nonClasse: number
}

interface Operation {
  amount: number
  currency: string
  description: string | null
}

const normalize = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const cents = (value: number): number => Math.round(value * 100) / 100

export function trackBudget(plan: BudgetPlan, mois: string, operations: Operation[]): BudgetTracking {
  const exclusions = plan.exclusions.map(normalize)
  const keywords = plan.categories.map((category) => category.motsCles.map(normalize))
  const spent = plan.categories.map(() => 0)
  let unclassified = 0
  for (const { amount, currency, description } of operations) {
    if (currency !== plan.devise) continue
    const label = normalize(description ?? '')
    if (exclusions.some((word) => label.includes(word))) continue
    const index = keywords.findIndex((words) => words.some((word) => label.includes(word)))
    // Un remboursement réduit sa catégorie ; une rentrée non classée n'est pas une dépense.
    if (index >= 0) spent[index] -= amount
    else if (amount < 0) unclassified -= amount
  }
  return {
    mois,
    devise: plan.devise,
    categories: plan.categories.map((category, index) => ({
      nom: category.nom,
      plafond: category.plafondMensuel,
      depense: cents(spent[index]),
    })),
    nonClasse: cents(unclassified),
  }
}

export const budgetService = {
  // null : pas de budget publié, ou aucune opération bancaire.
  async current(userId: string, today: string): Promise<BudgetTracking | null> {
    const [published, latest] = await Promise.all([
      agentsService.publication(userId, 'gauthieriche'),
      transactionsService.list(userId, { to: today, limit: 1, offset: 0 }),
    ])
    const plan = GauthierichePublication.safeParse(published?.publication).data?.budget
    if (!plan || !latest.data[0]) return null
    const month = latest.data[0].date.toISOString().slice(0, 7)
    const operations = await transactionsService.list(userId, { from: `${month}-01`, to: today, limit: 5000, offset: 0 })
    return trackBudget(plan, month, operations.data)
  },
}
