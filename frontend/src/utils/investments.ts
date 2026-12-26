// frontend/src/utils/investments.ts
import type { Investment } from '@/types'

// Placements à relever : jamais saisis, ou dernier relevé vieux d'un mois.
export function dueInvestments(investments: Investment[], today: string): Investment[] {
  return investments.filter(({ prochain }) => prochain === null || prochain <= today)
}
