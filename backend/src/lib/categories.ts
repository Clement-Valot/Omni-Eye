// backend/src/lib/categories.ts
//
// Classement des opérations bancaires. Pas de table de règles : la catégorie
// déjà choisie pour un libellé est la règle, relue dans transactions.category.
export const DEFAULT_CATEGORIES = [
  'Courses',
  'Restaurants',
  'Shopping',
  'Logement',
  'Loisirs',
  'Transport',
  'Santé',
  'Soins',
  'Formation',
  'Investissement',
] as const

// Argent déplacé entre ses propres comptes : ni dépense ni revenu.
export const INTERNAL_TRANSFER = 'Virement interne'

const DAY_MS = 86_400_000
const MATCH_DAYS = 3

export const fold = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Partie stable d'un libellé : « CARTE X12 03/12 EXEMPLE.COM » et le même
// achat un mois plus tard donnent la même clé. null : rien à reconnaître.
export function labelKey(description: string | null): string | null {
  if (!description) return null
  const label = fold(description).replace(/^.*\brefund from /, '')
  const parts = label.split(' · ').map((part) =>
    part
      .split(/\s+/)
      .filter((word) => !/\d/.test(word)) // dates, références, montants, numéros de carte
      .join(' ')
      .replace(/[^\p{L}]+/gu, ' ')
      .trim(),
  )
  const key = [...new Set(parts)].filter(Boolean).join(' ')
  // Commerçant dont le nom contient un chiffre : mieux vaut le libellé entier.
  return key || label || null
}

export interface Operation {
  id: string
  date: Date
  amount: number
  currency: string
  externalAccountId: string
  description: string | null
  category: string | null
}

const TRANSFER = /\bvir\b|\bvirement\b|\btransf\b|\btop-?up\b|\bbalance migration\b/

// Un virement sorti d'un compte et entré sur un autre, même montant à trois jours près.
function internalTransfers(operations: Operation[]): Operation[] {
  const transfers = operations.filter(({ description }) => description && TRANSFER.test(fold(description)))
  const credits = transfers.filter(({ amount }) => amount > 0)
  const found: Operation[] = []
  for (const debit of transfers) {
    if (debit.amount >= 0) continue
    const index = credits.findIndex(
      (credit) =>
        credit.currency === debit.currency &&
        Math.abs(credit.amount + debit.amount) < 0.005 &&
        Math.abs(credit.date.getTime() - debit.date.getTime()) <= MATCH_DAYS * DAY_MS &&
        (credit.externalAccountId !== debit.externalAccountId || credit.description === debit.description),
    )
    if (index >= 0) found.push(debit, ...credits.splice(index, 1))
  }
  return found
}

// Catégories à poser sur les opérations encore à classer, de la plus récente
// à la plus ancienne en entrée : le dernier choix l'emporte.
export function suggestCategories(operations: Operation[]): Map<string, string[]> {
  const known = new Map<string, string>()
  for (const { description, category } of operations) {
    const key = labelKey(description)
    if (key && category && !known.has(key)) known.set(key, category)
  }
  const isPending = ({ description, category }: Operation): boolean => {
    const key = labelKey(description)
    return category === null && !(key && known.has(key))
  }
  const transfers = internalTransfers(operations.filter(isPending))
  for (const { description } of transfers) known.set(labelKey(description)!, INTERNAL_TRANSFER)

  const result = new Map<string, string[]>()
  for (const { id, description, category } of operations) {
    const key = labelKey(description)
    const match = category === null && key ? known.get(key) : undefined
    if (match) result.set(match, [...(result.get(match) ?? []), id])
  }
  return result
}
