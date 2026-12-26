import { describe, expect, it } from 'vitest'
import { investmentReturns, nextStatement, orderStatements } from '../src/lib/investments'
import { SaveStatementsSchema } from '../src/types/investment'

describe('placements suivis à la main', () => {
  it('ne compte pas un versement comme un gain, mais compte les revenus reçus', () => {
    const releves = orderStatements({
      '2026-06-30': { valeur: 1600 },
      '2025-12-31': { valeur: 1000, verse: 1000 },
      '2026-12-31': { valeur: 1600, verse: 1500, revenus: 50 },
    })
    // Total versé non ressaisi en juin : repris de décembre.
    expect(releves.map(({ verse }) => verse)).toEqual([1000, 1000, 1500])
    // 1 000 placés, 500 ajoutés le dernier jour, 1 650 récupérés : +15 %.
    const { annees, moyen } = investmentReturns(releves, '2026-12-31')
    expect(annees).toEqual([{ annee: 2026, taux: expect.closeTo(15, 5), enCours: true }])
    expect(moyen).toBeCloseTo(15, 1)
  })

  it("mesure chaque année depuis le dernier relevé de l'année d'avant", () => {
    const releves = orderStatements({
      '2024-12-28': { valeur: 100 },
      '2025-06-28': { valeur: 90 },
      '2025-12-28': { valeur: 80 },
      '2026-01-28': { valeur: 88 },
    })
    expect(investmentReturns(releves, '2026-02-01').annees).toEqual([
      { annee: 2025, taux: expect.closeTo(-20, 5), enCours: false },
      { annee: 2026, taux: expect.closeTo(10, 5), enCours: true },
    ])
    expect(investmentReturns(releves.slice(0, 1), '2026-02-01')).toEqual({ annees: [], moyen: null })
  })

  it('attend le relevé suivant un mois plus tard, même en fin de mois', () => {
    expect(['2026-12-26', '2027-01-31', '2026-12-31'].map(nextStatement)).toEqual(['2027-01-26', '2027-02-28', '2027-01-31'])
  })

  it('refuse un relevé vide ou un placement inconnu', () => {
    const parse = (releves: unknown) => SaveStatementsSchema.safeParse({ date: '2026-12-26', releves }).success
    expect([parse({ per: { valeur: 10 } }), parse({}), parse({ livret: { valeur: 10 } }), parse({ per: { valeur: -1 } })]).toEqual([true, false, false, false])
  })
})
