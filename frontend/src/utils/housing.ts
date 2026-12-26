// frontend/src/utils/housing.ts
//
// Dépenses de l'appartement d'un mois : charges fixes et charges variables.
import type { RecurringExpense, SpendingOperation } from '@/types'

export const HOUSING_CATEGORY = 'Logement'

export interface HousingMonth {
  devise: string
  fixes: SpendingOperation[]
  aVenir: RecurringExpense[] // charges fixes pas encore prélevées ce mois-ci
  variables: SpendingOperation[]
  totalFixes: number // déjà payées
  totalAVenir: number
  totalVariables: number
}

// Mois « 2026-12 » qui ont des dépenses, du plus récent au plus ancien, mois en cours compris.
export function housingMonths(operations: SpendingOperation[], today: string): string[] {
  const months = operations.filter(({ category }) => category === HOUSING_CATEGORY).map(({ date }) => date.slice(0, 7))
  return [...new Set([today.slice(0, 7), ...months])].sort().reverse()
}

export function housingMonth(operations: SpendingOperation[], recurring: RecurringExpense[], month: string, today: string): HousingMonth {
  const inMonth = operations.filter(({ category, date }) => category === HOUSING_CATEGORY && date.slice(0, 7) === month)
  const upcoming =
    month === today.slice(0, 7) ? recurring.filter(({ categorie, prochaine }) => categorie === HOUSING_CATEGORY && prochaine.slice(0, 7) === month) : []
  // Pas de conversion de change : l'euro, sinon la première devise rencontrée.
  const currencies = [...inMonth.map(({ currency }) => currency), ...upcoming.map(({ devise }) => devise)]
  const devise = currencies.length === 0 || currencies.includes('EUR') ? 'EUR' : currencies[0]

  const spent = inMonth.filter(({ currency }) => currency === devise)
  const fixes = spent.filter(({ recurrente }) => recurrente)
  const variables = spent.filter(({ recurrente }) => !recurrente)
  const aVenir = upcoming.filter((expense) => expense.devise === devise)
  const total = (list: SpendingOperation[]): number => list.reduce((sum, { amount }) => sum - amount, 0)
  return {
    devise,
    fixes,
    aVenir,
    variables,
    totalFixes: total(fixes),
    totalAVenir: aVenir.reduce((sum, { montant }) => sum + montant, 0),
    totalVariables: total(variables),
  }
}
