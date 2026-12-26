// frontend/src/utils/furnishings.ts
import type { Furnishing, FurnishingInput } from '@/types'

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

export const remainingToBuy = (items: Furnishing[]): Furnishing[] =>
  items.filter(({ achete }) => !achete).sort((a, b) => (a.priorite ?? 5) - (b.priorite ?? 5))

export function estimateLabel({ prixMin, prixMax }: Pick<Furnishing, 'prixMin' | 'prixMax'>, format: (value: number) => string): string {
  if (prixMin !== null && prixMax !== null && prixMin !== prixMax) return `${format(prixMin)} à ${format(prixMax)}`
  const price = prixMin ?? prixMax
  return price === null ? '' : `environ ${format(price)}`
}

export const toInput = ({ id: _id, ...item }: Furnishing): FurnishingInput => item
