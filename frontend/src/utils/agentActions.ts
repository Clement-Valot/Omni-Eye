import type { AgentAction, FinishedAction, Projection } from '@/types'

export const actionKey = ({ titre, echeance }: { titre: string; echeance?: string }): string => `${titre}|${echeance ?? ''}`

// Dans l'ordre de priorité choisi par l'agent.
export function pendingActions(actions: AgentAction[], journal: FinishedAction[]): AgentAction[] {
  const done = new Set(journal.map(actionKey))
  return actions.filter((action) => !done.has(actionKey(action)))
}

// Capital après `years` années : versements en fin de mois, intérêts composés.
export function projectedCapital(start: number, monthly: number, annualPct: number, years: number): number {
  const months = years * 12
  const rate = (1 + annualPct / 100) ** (1 / 12) - 1
  if (rate === 0) return start + monthly * months
  const growth = (1 + rate) ** months
  return start * growth + (monthly * (growth - 1)) / rate
}

// Quatre échéances au plus, la dernière toujours comprise.
export function projectionYears({ annees }: Projection): number[] {
  const step = annees / 4
  return [...new Set([1, 2, 3, 4].map((n) => Math.max(1, Math.round(step * n))))]
}
