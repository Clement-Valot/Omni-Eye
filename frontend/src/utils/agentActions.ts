import type { AgentAction, FinishedAction, Projection, ProjectionScenario } from '@/types'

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

// Moyenne des vingt inflations annuelles 2006 à 2025 publiées par l'Insee.
export const AVERAGE_INFLATION_PCT = 1.6

// Pouvoir d'achat, en euros d'aujourd'hui, d'une somme détenue dans `years` années.
export function realValue(amount: number, inflationPct: number, years: number): number {
  return amount / (1 + inflationPct / 100) ** years
}

// Seul le scénario équilibré est affiché. À défaut de ce nom, celui du milieu.
export function balancedScenario({ scenarios }: Projection): ProjectionScenario | undefined {
  return scenarios.find(({ nom }) => /équilibr/i.test(nom)) ?? scenarios[Math.floor((scenarios.length - 1) / 2)]
}
