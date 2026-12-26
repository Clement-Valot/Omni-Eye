// backend/src/lib/recurring.ts
//
// Dépenses mensuelles et paye repérées dans les opérations : même libellé, montant
// proche, une fois par mois, à quelques jours près.
import { counterparty, INTERNAL_TRANSFER, isRefund, labelKey, type Operation } from './categories'

const DAY_MS = 86_400_000
const AMOUNT_TOLERANCE = 0.1 // révision de tarif ; au-delà, deux abonnements du même fournisseur
const DAY_TOLERANCE = 4 // week-ends et jours fériés
const LATE_DAYS = 10 // sans nouvelle après ce délai, l'abonnement est considéré comme arrêté

export interface RecurringExpense {
  nom: string
  montant: number // dernier montant prélevé
  devise: string
  categorie: string | null
  jour: number // jour du mois
  derniere: string
  prochaine: string
}

export type Payday = Omit<RecurringExpense, 'categorie'>

const iso = (date: Date): string => date.toISOString().slice(0, 10)
const monthIndex = (date: Date): number => date.getUTCFullYear() * 12 + date.getUTCMonth()

// Jour `day` du mois, ramené au dernier jour des mois courts.
function dateIn(month: number, day: number): Date {
  const year = Math.floor(month / 12)
  const lastDay = new Date(Date.UTC(year, (month % 12) + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month % 12, Math.min(day, lastDay)))
}

// Jour habituel, ou null si les dates sont trop dispersées. La médiane basse :
// un week-end ne fait que retarder un prélèvement.
function usualDay(dates: Date[]): number | null {
  let days = dates.map((date) => date.getUTCDate())
  // Autour d'une fin de mois, le 1er suit le 31.
  if (Math.max(...days) - Math.min(...days) > 15) days = days.map((day) => (day <= 15 ? day + 31 : day))
  days.sort((a, b) => a - b)
  if (days[days.length - 1] - days[0] > DAY_TOLERANCE) return null
  const median = days[Math.floor((days.length - 1) / 2)]
  return median > 31 ? median - 31 : median
}

// Échéance qui suit `last`, ou null si elle a cessé.
function nextDate(last: Operation, jour: number, latest: number, today: string): string | null {
  // Opération de fin de mois passée au 1er du mois suivant : elle compte pour le mois d'avant.
  const paidMonth = monthIndex(last.date) - (jour - last.date.getUTCDate() > 15 ? 1 : 0)
  let month = paidMonth + 1
  // Comparé à la dernière opération reçue, pas à aujourd'hui : une synchro ancienne n'est pas un arrêt.
  if (dateIn(month, jour).getTime() + LATE_DAYS * DAY_MS < latest) return null
  while (dateIn(month, jour).getTime() + LATE_DAYS * DAY_MS < Date.parse(today)) month += 1
  return iso(dateIn(month, jour))
}

// Prélèvements mensuels, abonnements arrêtés compris. `operations` de la plus récente à la plus ancienne.
function monthlyExpenses(operations: Operation[]): Array<{ cluster: Operation[]; jour: number }> {
  const groups = new Map<string, Operation[][]>()
  for (const operation of operations) {
    const key = labelKey(operation.description)
    if (!key || operation.amount >= 0 || operation.category === INTERNAL_TRANSFER) continue
    const id = `${operation.currency}|${key}`
    const clusters = groups.get(id) ?? []
    const near = clusters.find(([{ amount }]) => Math.abs(operation.amount / amount - 1) <= AMOUNT_TOLERANCE)
    if (near) near.push(operation)
    else clusters.push([operation])
    groups.set(id, clusters)
  }

  return [...groups.values()].flat().flatMap((cluster) => {
    const months = new Set(cluster.map(({ date }) => monthIndex(date)))
    if (months.size < 2 || months.size !== cluster.length) return []
    const jour = usualDay(cluster.map(({ date }) => date))
    return jour === null ? [] : [{ cluster, jour }]
  })
}

export function recurringIds(operations: Operation[]): Set<string> {
  return new Set(monthlyExpenses(operations).flatMap(({ cluster }) => cluster.map(({ id }) => id)))
}

// `operations` de la plus récente à la plus ancienne.
export function recurringExpenses(operations: Operation[], today: string): RecurringExpense[] {
  const latest = new Map<string, number>()
  for (const { externalAccountId, date } of operations) {
    if (!latest.has(externalAccountId)) latest.set(externalAccountId, date.getTime())
  }

  const found: RecurringExpense[] = []
  for (const { cluster, jour } of monthlyExpenses(operations)) {
    const [last] = cluster
    const prochaine = nextDate(last, jour, latest.get(last.externalAccountId)!, today)
    if (!prochaine) continue

    found.push({
      nom: counterparty(last.description),
      montant: -last.amount,
      devise: last.currency,
      categorie: last.category,
      jour,
      derniere: iso(last.date),
      prochaine,
    })
  }
  return found.sort((a, b) => a.jour - b.jour || b.montant - a.montant)
}

// Paye : la plus grosse rentrée mensuelle d'une même source. Son montant peut
// varier (primes, heures) ; un autre virement de l'employeur, plus petit, est ignoré.
export function payday(operations: Operation[], today: string): Payday | null {
  const groups = new Map<string, Map<number, Operation>>()
  for (const operation of operations) {
    const key = labelKey(operation.description)
    if (!key || operation.amount <= 0 || operation.category === INTERNAL_TRANSFER || isRefund(operation.description)) continue
    const id = `${operation.currency}|${key}`
    const months = groups.get(id) ?? new Map<number, Operation>()
    const month = monthIndex(operation.date)
    if (operation.amount > (months.get(month)?.amount ?? 0)) months.set(month, operation)
    groups.set(id, months)
  }

  let best: Payday | null = null
  for (const months of groups.values()) {
    // Un remboursement de frais versé par l'employeur n'est pas une paye.
    const highest = Math.max(...[...months.values()].map(({ amount }) => amount))
    const received = [...months.values()].filter(({ amount }) => amount >= highest / 2)
    const jour = received.length < 2 ? null : usualDay(received.map(({ date }) => date))
    if (jour === null) continue
    const [last] = received
    const latest = operations.find(({ externalAccountId }) => externalAccountId === last.externalAccountId)!
    const prochaine = nextDate(last, jour, latest.date.getTime(), today)
    if (!prochaine || (best && best.montant >= last.amount)) continue
    best = {
      nom: counterparty(last.description),
      montant: last.amount,
      devise: last.currency,
      jour,
      derniere: iso(last.date),
      prochaine,
    }
  }
  return best
}
