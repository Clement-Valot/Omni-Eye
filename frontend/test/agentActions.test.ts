import { describe, expect, it } from 'vitest'
import { pendingActions, projectedCapital, projectionYears } from '../src/utils/agentActions'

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

  it('finit toujours sur la durée demandée', () => {
    const years = (annees: number) => projectionYears({ annees, devise: 'EUR', capitalDepart: 0, scenarios: [] })
    expect(years(20)).toEqual([5, 10, 15, 20])
    expect(years(1)).toEqual([1])
    expect(years(3)).toEqual([1, 2, 3])
  })
})
