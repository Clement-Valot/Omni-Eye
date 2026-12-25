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

const REFUND = /^.*\brefund from /

export const fold = (value: string): string => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

// Mots de la banque : seuls, ils ne désignent aucun commerçant.
const BANK_WORDS = new Set(
  'a au achat avec carte cb commerce date de du electronique emis eur europeen facture instantane motif paiement par pour prelevement recu ref retrait sepa vir virement'.split(' '),
)

// Partie stable d'un libellé : « CARTE X12 03/12 EXEMPLE.COM » et le même
// achat un mois plus tard donnent la même clé. null : rien à reconnaître.
export function labelKey(description: string | null): string | null {
  if (!description) return null
  const label = fold(description).replace(REFUND, '')
  const build = (keep: (word: string) => boolean): string => {
    const parts = label.split(' · ').map((part) =>
      part.split(/\s+/).filter(keep).join(' ').replace(/[^\p{L}\d]+/gu, ' ').trim(),
    )
    return [...new Set(parts)].filter(Boolean).join(' ')
  }
  // Sans dates, références, montants ni numéros de carte.
  const key = build((word) => !/\d/.test(word))
  if (key.split(' ').some((word) => word && !BANK_WORDS.has(word))) return key
  // Commerçant dont le nom contient un chiffre : garder les mots mixtes.
  return build((word) => /\p{L}/u.test(word)) || label
}

export const isRefund = (description: string | null): boolean => description !== null && REFUND.test(fold(description))

// Nom lisible de l'autre partie : « PRELEVEMENT 12 DE: EXEMPLE SA ID: … » → « Exemple Sa ».
export function counterparty(description: string | null): string {
  if (!description) return 'Sans libellé'
  const party = /\b(?:DE|POUR):\s*(.+?)(?=\s+(?:ID|IBAN|DATE|MOTIF|REF)\s*:|$)/.exec(description)?.[1]
  const words = (party ?? description.split(' · ')[0])
    .replace(/^CARTE\s+X\d+(\s+TRANSF)?\s+\d+\/\d+\s+/i, '')
    .replace(/\s+(COMMERCE ELECTRONIQUE|[\d,.]+ EUR\b|N°|CAPITAL AMORTI|BQ [A-Z]+ CPT).*$/i, '')
    .replace(/^(MONSIEUR|MADAME|MLLE|MELLE|MLE|MME|MR|M)\.?\s+/i, '')
    .split(/\s+/)
    .filter((word) => /\p{L}/u.test(word))
  const name = words.join(' ') || description
  // Les libellés tout en capitales deviennent lisibles ; un sigle isolé (SFR) reste tel quel.
  if (name !== name.toUpperCase() || (words.length === 1 && name.length <= 5)) return name
  return name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (letter) => letter.toUpperCase())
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

const TRANSFER = /\bvir\b|\bvirement\b|\btransf(?:er|ert)?\b|\btop-?up\b|\bbalance migration\b/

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
