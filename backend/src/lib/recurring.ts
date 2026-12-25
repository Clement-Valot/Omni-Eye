// backend/src/lib/recurring.ts
//
// Dépenses mensuelles repérées dans les opérations : même libellé, montant
// proche, une fois par mois, à quelques jours près.
import { counterparty, INTERNAL_TRANSFER, labelKey, type Operation } from './categories'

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

// `operations` de la plus récente à la plus ancienne.
export function recurringExpenses(operations: Operation[], today: string): RecurringExpense[] {
  const latest = new Map<string, number>()
  const groups = new Map<string, Operation[][]>()
  for (const operation of operations) {
    const account = operation.externalAccountId
    if (!latest.has(account)) latest.set(account, operation.date.getTime())
    const key = labelKey(operation.description)
    if (!key || operation.amount >= 0 || operation.category === INTERNAL_TRANSFER) continue
    const id = `${operation.currency}|${key}`
    const clusters = groups.get(id) ?? []
    const near = clusters.find(([{ amount }]) => Math.abs(operation.amount / amount - 1) <= AMOUNT_TOLERANCE)
    if (near) near.push(operation)
    else clusters.push([operation])
    groups.set(id, clusters)
  }

  const found: RecurringExpense[] = []
  for (const cluster of [...groups.values()].flat()) {
    const months = new Set(cluster.map(({ date }) => monthIndex(date)))
    if (months.size < 2 || months.size !== cluster.length) continue
    const jour = usualDay(cluster.map(({ date }) => date))
    if (jour === null) continue

    const [last] = cluster
    // Prélèvement de fin de mois passé au 1er du mois suivant : il compte pour le mois d'avant.
    const paidMonth = monthIndex(last.date) - (jour - last.date.getUTCDate() > 15 ? 1 : 0)
    let month = paidMonth + 1
    // Comparé à la dernière opération reçue, pas à aujourd'hui : une synchro ancienne n'est pas un arrêt.
    if (dateIn(month, jour).getTime() + LATE_DAYS * DAY_MS < latest.get(last.externalAccountId)!) continue
    while (dateIn(month, jour).getTime() + LATE_DAYS * DAY_MS < Date.parse(today)) month += 1

    found.push({
      nom: counterparty(last.description),
      montant: -last.amount,
      devise: last.currency,
      categorie: last.category,
      jour,
      derniere: iso(last.date),
      prochaine: iso(dateIn(month, jour)),
    })
  }
  return found.sort((a, b) => a.jour - b.jour || b.montant - a.montant)
}
