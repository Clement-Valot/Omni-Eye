// frontend/src/utils/furnishings.ts
import type { Furnishing, FurnishingInput } from '@/types'
import { addDays } from './date'

export const PRIORITIES = ['Indispensable', 'Utile', 'Pratique', 'Gadget'] as const // priorité 1 à 4

export interface FurnishingGroup {
  type: string
  items: Furnishing[]
  total: number // prix payés connus
}

export const totalPaid = (items: Furnishing[]): number => items.reduce((sum, { prix }) => sum + (prix ?? 0), 0)

// Achats par type, le plus coûteux d'abord ; dans un type, le plus récent
// d'abord, les achats sans date à la fin.
export function purchasesByType(items: Furnishing[]): FurnishingGroup[] {
  const groups = new Map<string, Furnishing[]>()
  for (const item of items) if (item.achete) groups.set(item.type, [...(groups.get(item.type) ?? []), item])
  return [...groups]
    .map(([type, bought]) => ({
      type,
      items: bought.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
      total: totalPaid(bought),
    }))
    .sort((a, b) => b.total - a.total)
}

export interface PurchaseDay {
  period: string
  cumulative: number // dépensé jusque-là, achats sans date compris
  curve: number // le même, arrondi pour le tracé
  spending: number
  purchases: number
}

// Moyenne des jours voisins, sur autant de jours de chaque côté : le cumul reste
// croissant, et la fenêtre se resserre aux bords pour garder le premier et le dernier montant exacts.
function smooth(values: number[], reach: number): number[] {
  const sums = [0]
  for (const value of values) sums.push(sums[sums.length - 1] + value)
  return values.map((_, index) => {
    const side = Math.min(reach, index, values.length - 1 - index)
    return (sums[index + side + 1] - sums[index - side]) / (2 * side + 1)
  })
}

// Un point par jour de `from` à `to`, au plus tôt la veille du premier achat
// daté. Les achats sans date sont comptés dès le départ : la courbe finit au total.
export function purchaseDays(items: Furnishing[], from: string, to: string): PurchaseDay[] {
  const dated = items.filter((item): item is Furnishing & { date: string } => item.achete && item.date !== null)
  if (dated.length === 0) return []
  const days = new Map<string, Furnishing[]>()
  for (const item of dated) days.set(item.date, [...(days.get(item.date) ?? []), item])
  const eve = addDays([...days.keys()].sort()[0], -1)
  const start = from > eve ? from : eve
  let cumulative = totalPaid([...undatedPurchases(items), ...dated.filter(({ date }) => date < start)])
  const points: Array<Omit<PurchaseDay, 'curve'>> = []
  for (let period = start; period <= to; period = addDays(period, 1)) {
    const bought = days.get(period) ?? []
    const spending = totalPaid(bought)
    cumulative += spending
    points.push({ period, cumulative, spending, purchases: bought.length })
  }
  const reach = Math.round(points.length / 30)
  // Deux passages : un seul donnerait des segments droits.
  const curve = smooth(smooth(points.map((point) => point.cumulative), reach), reach)
  return points.map((point, index) => ({ ...point, curve: curve[index] }))
}

// Sur une longue période, un jour fait un pixel ou deux : viser une colonne
// tombe souvent sur un jour voisin. Rend l'achat le plus proche, s'il est à portée.
export function nearestPurchaseDay(days: PurchaseDay[], period: string): PurchaseDay | undefined {
  const index = days.findIndex((day) => day.period === period)
  const reach = Math.floor(days.length / 60)
  for (let offset = 0; offset <= reach; offset++)
    for (const day of [days[index - offset], days[index + offset]]) if (day && day.purchases > 0) return day
  return days[index]
}

export const undatedPurchases = (items: Furnishing[]): Furnishing[] => items.filter(({ achete, date }) => achete && date === null)

export const purchaseCount = (count: number): string => `${count} achat${count > 1 ? 's' : ''}`

export const remainingToBuy = (items: Furnishing[]): Furnishing[] =>
  items.filter(({ achete }) => !achete).sort((a, b) => (a.priorite ?? 5) - (b.priorite ?? 5))

export function estimateLabel({ prixMin, prixMax }: Pick<Furnishing, 'prixMin' | 'prixMax'>, format: (value: number) => string): string {
  if (prixMin !== null && prixMax !== null && prixMin !== prixMax) return `${format(prixMin)} à ${format(prixMax)}`
  const price = prixMin ?? prixMax
  return price === null ? '' : `environ ${format(price)}`
}

export const toInput = ({ id: _id, ...item }: Furnishing): FurnishingInput => item
