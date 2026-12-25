import { describe, expect, it } from 'vitest'
import { projectedCapital, realValue } from '../src/utils/agentActions'
import { guessSymbol, toPositions } from '../src/utils/imports/portfolio'
import { periodLabel, periodsOf } from '../src/utils/period'
import { labelSpot, sectorsOf } from '../src/utils/pie'
import { totalGain } from '../src/utils/portfolio'

describe('camembert', () => {
  it("n'écrit que dans les parts assez grandes", () => {
    const [half, third, small] = sectorsOf([50, 47, 3])
    expect(half).toEqual({ start: 0, end: Math.PI })
    expect(labelSpot(half, 200, 100, 36)).not.toBeNull()
    expect(labelSpot(third, 200, 100, 36)).not.toBeNull()
    expect(labelSpot(small, 200, 100, 36)).toBeNull()
    expect(labelSpot(sectorsOf([1])[0], 200, 100, 36)).toEqual([0, 0])
  })
})

describe('périodes', () => {
  it('regroupe les mois', () => {
    const months = ['2027-01', '2026-12', '2026-10', '2026-09']
    expect(periodsOf(months, 'trimestre')).toEqual(['2027-T1', '2026-T4', '2026-T3'])
    expect(periodsOf(months, 'annee')).toEqual(['2027', '2026'])
    expect(['2027-T1', '2026-T4', '2026', '2026-12'].map(periodLabel)).toEqual(['1er trimestre 2027', '4e trimestre 2026', '2026', 'décembre 2026'])
  })
})

describe('projection', () => {
  it("fait perdre de la valeur à l'épargne non placée", () => {
    expect(projectedCapital(1000, 100, 0, 10)).toBe(13_000)
    expect(realValue(13_000, 2, 10)).toBeCloseTo(10_664.5, 0)
  })
})

describe('actions détenues', () => {
  it('lit le tableau où qu’il commence, sans la ligne de total', () => {
    expect(
      toPositions([
        [null, 'Mes placements'],
        [null, 'Placement', 'Entreprise', 'Nombre Actions', 'prix achat', 'prix actuel', 'valeur achat'],
        [null, 'PEA', 'Société Générale', 2, 20.5, 60, 41],
        [null, null, 'Inconnue SA', '1,5', '10 €', 12, 15],
        [null, 'Total', null, 3.5, null, null, 56],
      ]),
    ).toEqual([
      { placement: 'PEA', valeur: 'Société Générale', symbole: 'GLE.PA', nombre: 2, prixAchat: 20.5 },
      { placement: 'PEA', valeur: 'Inconnue SA', symbole: '', nombre: 1.5, prixAchat: 10 },
    ])
    expect(() => toPositions([['Date', 'Montant']])).toThrow('Colonnes introuvables')
    expect(['LVMH', 'Alphabet A', 'Orangina', "L'Oréal"].map(guessSymbol)).toEqual(['MC.PA', 'GOOGL', '', 'OR.PA'])
  })

  it('rapporte la plus-value aux sommes investies', () => {
    const line = (prixAchat: number, cours: number | null) => ({ placement: 'a', valeur: 'b', symbole: 'c', nombre: 1, prixAchat, cours, heure: null })
    // +100 % sur 10 €, 0 % sur 90 € : +10 %, pas la moyenne de 50 %.
    expect(totalGain([line(10, 20), line(90, 90), line(500, null)])).toEqual({ achat: 100, valeur: 110, ecart: 10, pct: 10 })
  })
})
