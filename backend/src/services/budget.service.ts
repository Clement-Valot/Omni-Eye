// backend/src/services/budget.service.ts
//
// Dépenses d'une période par catégorie, revenus par source, dépenses mensuelles
// et paye. Les catégories sont celles de l'utilisateur (transactions.category) ; Gauthiériche peut leur fixer un plafond.
import { counterparty, fold, INTERNAL_TRANSFER, isRefund } from '../lib/categories'
import { payday, recurringExpenses, recurringIds, type Payday, type RecurringExpense } from '../lib/recurring'
import { agentsService } from './agents.service'
import { categoriesService } from './categories.service'
import { notesService } from './notes.service'

export interface BudgetTracking {
  periode: string // "2026-12", "2026-T4" ou "2026"
  moisDisponibles: string[] // du plus récent au plus ancien
  devise: string
  categories: Array<{ nom: string; depense: number; plafond?: number }> // par montant décroissant
  nonClasse: number
  revenus: Array<{ nom: string; cle: string; montant: number }> // par source, montant décroissant
}

// Part du camembert où compte une opération. `cle` : nom de la catégorie, ''
// à classer, ou payeur pour un revenu : le motif du virement change d'un mois à l'autre.
export interface BudgetSlice {
  sens: 'depense' | 'revenu'
  cle: string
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

// Mois « YYYY-MM » compris dans la période ?
export function inPeriod(mois: string, periode: string): boolean {
  const quarter = /^(\d{4})-T(\d)$/.exec(periode)
  if (!quarter) return mois.startsWith(periode)
  return mois.startsWith(quarter[1]) && Math.ceil(Number(mois.slice(5)) / 3) === Number(quarter[2])
}

export function sliceOperations<T extends Operation>(operations: T[]): { devise: string; lignes: Array<T & BudgetSlice> } {
  // Pas de conversion de change : seule la devise la plus utilisée est suivie.
  const counts = new Map<string, number>()
  for (const { currency } of operations) counts.set(currency, (counts.get(currency) ?? 0) + 1)
  const devise = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'EUR'

  const lignes = operations
    .filter(({ currency, category }) => currency === devise && category !== INTERNAL_TRANSFER)
    .map((operation) => {
      const { amount, category, description } = operation
      // Un remboursement réduit les dépenses : ce n'est pas un revenu.
      const slice: BudgetSlice =
        category || amount < 0 || isRefund(description)
          ? { sens: 'depense', cle: category ?? '' }
          : { sens: 'revenu', cle: fold(counterparty(description)) }
      return { ...operation, ...slice }
    })
  return { devise, lignes }
}

export function trackBudget(
  operations: Operation[],
  ceilings: Map<string, number> = new Map(),
): Pick<BudgetTracking, 'devise' | 'categories' | 'nonClasse' | 'revenus'> {
  const { devise, lignes } = sliceOperations(operations)
  const spent = new Map<string, number>()
  let unclassified = 0
  const income = new Map<string, { nom: string; cle: string; montant: number }>()
  for (const { amount, description, sens, cle } of lignes) {
    if (sens === 'revenu') {
      const source = income.get(cle) ?? { nom: counterparty(description), cle, montant: 0 }
      source.montant += amount
      income.set(cle, source)
    } else if (cle) spent.set(cle, (spent.get(cle) ?? 0) - amount)
    else unclassified -= amount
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
      .map((source) => ({ ...source, montant: cents(source.montant) }))
      .sort((a, b) => b.montant - a.montant),
  }
}

export const budgetService = {
  // Sans période demandée : le dernier mois qui a des opérations. null : aucune opération.
  async period(userId: string, today: string, requested?: string): Promise<BudgetTracking | null> {
    const [published, all] = await Promise.all([
      agentsService.publication(userId, 'gauthieriche'),
      categoriesService.operations(userId),
    ])
    const operations = all.filter(({ date }) => day(date) <= today)
    const moisDisponibles = [...new Set(operations.map(({ date }) => month(date)))]
    const periode = requested ?? moisDisponibles[0]
    if (!periode) return null
    // Plafonds mensuels : multipliés par le nombre de mois qui ont des opérations.
    const months = moisDisponibles.filter((mois) => inPeriod(mois, periode)).length
    const ceilings = [...readCeilings(published?.publication)].map(([nom, plafond]) => [nom, plafond * months] as const)
    return {
      periode,
      moisDisponibles,
      ...trackBudget(
        operations.filter(({ date }) => inPeriod(month(date), periode)),
        new Map(ceilings),
      ),
    }
  },

  // Opérations comptées sur la période, avec la part où chacune est rangée.
  async operations(userId: string, today: string, periode: string) {
    const [all, notes] = await Promise.all([categoriesService.operations(userId), notesService.all(userId)])
    const counted = all.filter(({ date }) => day(date) <= today && inPeriod(month(date), periode))
    return sliceOperations(counted).lignes.map((operation) => ({ ...operation, note: notes[operation.id] ?? null }))
  },

  // Dépenses jour par jour, hors virements entre ses propres comptes.
  async spending(userId: string, from: string, to: string) {
    const [all, notes] = await Promise.all([categoriesService.operations(userId), notesService.all(userId)])
    const recurring = recurringIds(all)
    return all
      .filter(({ amount, category, date }) => amount < 0 && category !== INTERNAL_TRANSFER && day(date) >= from && day(date) <= to)
      .map((operation) => ({ ...operation, nom: counterparty(operation.description), note: notes[operation.id] ?? null, recurrente: recurring.has(operation.id) }))
  },

  async recurring(userId: string, today: string): Promise<RecurringExpense[]> {
    return recurringExpenses(await categoriesService.operations(userId), today)
  },

  async calendar(userId: string, today: string): Promise<{ depenses: RecurringExpense[]; paye: Payday | null }> {
    const operations = await categoriesService.operations(userId)
    return { depenses: recurringExpenses(operations, today), paye: payday(operations, today) }
  },
}
