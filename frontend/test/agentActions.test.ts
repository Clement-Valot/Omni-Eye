import { describe, expect, it } from 'vitest'
import { balancedScenario, pendingActions, projectedCapital } from '../src/utils/agentActions'

describe("actions et projection d'un agent", () => {
  it('écarte une action terminée, mais pas la même à une autre échéance', () => {
    const action = (echeance?: string) => ({ titre: 'Virer 200 €', echeance, etapes: ['Virer'] })
    const journal = [{ id: '1', titre: 'Virer 200 €', echeance: '2027-01-05', etapes: [], date: '2027-01-04' }]
    expect(pendingActions([action('2027-01-05'), action('2027-02-05'), action()], journal)).toEqual([
      action('2027-02-05'),
      action(),
    ])
  })

  it('compose les intérêts et additionne sans rendement', () => {
    expect(projectedCapital(1000, 0, 5, 2)).toBeCloseTo(1102.5)
    expect(projectedCapital(1000, 100, 0, 1)).toBe(2200)
    // 100 € par mois à 12 % effectifs pendant un an : 12 / (1,12^(1/12) - 1)
    expect(projectedCapital(0, 100, 12, 1)).toBeCloseTo(12 / (1.12 ** (1 / 12) - 1), 5)
  })

  it('retient le scénario équilibré, sinon celui du milieu', () => {
    const pick = (...noms: string[]) =>
      balancedScenario({
        annees: 10,
        devise: 'EUR',
        capitalDepart: 0,
        scenarios: noms.map((nom) => ({ nom, versementMensuel: 1, rendementAnnuelPct: 1, hypothese: 'x' })),
      })?.nom
    expect(pick('Dynamique', 'Prudent', 'Équilibré')).toBe('Équilibré')
    expect(pick('A', 'B', 'C')).toBe('B')
    expect(pick('A')).toBe('A')
    expect(pick()).toBeUndefined()
  })
})
