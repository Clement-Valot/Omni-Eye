// frontend/src/utils/housing.ts
//
// Dépenses de l'appartement sur une période : charges fixes et charges variables.
import type { Furnishing, RecurringExpense, SpendingOperation } from '@/types'
import { periodOf, type PeriodKind } from './period'

export const HOUSING_CATEGORY = 'Logement'

export interface DatedPurchase extends Furnishing {
  date: string
  prix: number
}

export interface HousingPeriod {
  devise: string
  fixes: SpendingOperation[]
  aVenir: RecurringExpense[] // charges fixes pas encore prélevées ce mois-ci
  variables: SpendingOperation[]
  achats: DatedPurchase[] // charges variables absentes des relevés
  totalFixes: number // déjà payées
  totalAVenir: number
  totalVariables: number
}

function groupBy<T>(items: Iterable<T>, keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item])
  return groups
}

const dayOf = ({ date }: SpendingOperation): string => date.slice(0, 10)
const spentOn = (operations: SpendingOperation[]): number => operations.reduce((sum, { amount }) => sum - amount, 0)

// Un jour est couvert quand chaque banque en a un relevé. Reconnecter une banque
// crée un autre compte, parfois du même libellé : leurs périodes s'ajoutent sans
// couvrir le trou entre les deux.
export function bankCoverage(operations: SpendingOperation[], today: string): (day: string) => boolean {
  const accounts = new Map<string, { bank: string; from: string; to: string }>()
  for (const operation of operations) {
    const day = dayOf(operation)
    const known = accounts.get(operation.externalAccountId)
    accounts.set(operation.externalAccountId, {
      bank: operation.account.split(' · ')[0],
      from: known && known.from < day ? known.from : day,
      to: known && known.to > day ? known.to : day,
    })
  }
  const banks = [...groupBy(accounts.values(), ({ bank }) => bank).values()].map((spans) => {
    const latest = spans.reduce((last, span) => (span.to > last.to ? span : last))
    return spans.map((span) => (span === latest ? { ...span, to: today } : span))
  })
  return (day) => banks.length > 0 && banks.every((spans) => spans.some(({ from, to }) => day >= from && day <= to))
}

// Achats d'Ameublement des jours sans relevé complet. Si une dépense « Logement »
// du même jour couvre déjà ces achats, c'est la même : elle seule compte.
export function missingPurchases(items: Furnishing[], operations: SpendingOperation[], today: string): DatedPurchase[] {
  const isCovered = bankCoverage(operations, today)
  const paid = items.filter((item): item is DatedPurchase => item.achete && item.date !== null && !!item.prix && !isCovered(item.date))
  return [...groupBy(paid, ({ date }) => date)].flatMap(([day, purchases]) => {
    const cost = purchases.reduce((sum, { prix }) => sum + prix, 0)
    const banked = spentOn(operations.filter((operation) => operation.category === HOUSING_CATEGORY && dayOf(operation) === day))
    return banked >= cost - 1 ? [] : purchases
  })
}

// Mois « 2026-12 » qui ont des dépenses, du plus récent au plus ancien, mois en cours compris.
export function housingMonths(operations: SpendingOperation[], purchases: DatedPurchase[], today: string): string[] {
  const days = [...operations.filter(({ category }) => category === HOUSING_CATEGORY), ...purchases].map(({ date }) => date.slice(0, 7))
  return [...new Set([today.slice(0, 7), ...days])].sort().reverse()
}

export function housingPeriod(
  operations: SpendingOperation[],
  purchases: DatedPurchase[],
  recurring: RecurringExpense[],
  { kind, period, today }: { kind: PeriodKind; period: string; today: string },
): HousingPeriod {
  const isInPeriod = (date: string): boolean => periodOf(date.slice(0, 7), kind) === period
  const inPeriod = operations.filter(({ category, date }) => category === HOUSING_CATEGORY && isInPeriod(date))
  const upcoming = isInPeriod(today)
    ? recurring.filter(({ categorie, prochaine }) => categorie === HOUSING_CATEGORY && prochaine.slice(0, 7) === today.slice(0, 7))
    : []
  const achats = purchases.filter(({ date }) => isInPeriod(date))
  // Pas de conversion de change : l'euro, sinon la première devise rencontrée.
  const currencies = [...inPeriod.map(({ currency }) => currency), ...upcoming.map(({ devise }) => devise)]
  const devise = achats.length > 0 || currencies.length === 0 || currencies.includes('EUR') ? 'EUR' : currencies[0]

  const spent = inPeriod.filter(({ currency }) => currency === devise)
  const fixes = spent.filter(({ recurrente }) => recurrente)
  const variables = spent.filter(({ recurrente }) => !recurrente)
  const aVenir = upcoming.filter((expense) => expense.devise === devise)
  return {
    devise,
    fixes,
    aVenir,
    variables,
    achats,
    totalFixes: spentOn(fixes),
    totalAVenir: aVenir.reduce((sum, { montant }) => sum + montant, 0),
    totalVariables: spentOn(variables) + achats.reduce((sum, { prix }) => sum + prix, 0),
  }
}
