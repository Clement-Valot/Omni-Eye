import { describe, expect, it } from 'vitest'
import { projectedCapital, realValue } from '../src/utils/agentActions'
import { guessSymbol, toIsoDate, toPositions } from '../src/utils/imports/portfolio'
import { periodLabel, periodsOf } from '../src/utils/period'
import { labelSpot, sectorsOf } from '../src/utils/pie'
import { dueInvestments } from '../src/utils/investments'
import { isReached, totalGain, yearMarks } from '../src/utils/portfolio'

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

  it("lit la date d'achat et le seuil", () => {
    expect([45_291, '01/03/2024', '1.3.2024', '', null, 'x'].map(toIsoDate)).toEqual(['2023-12-31', '2024-03-01', '2024-03-01', undefined, undefined, undefined])
    const seuil = { sens: 'baisse' as const, prix: 10, justification: '', sources: [], publieLe: '' }
    expect([isReached(seuil, 9), isReached(seuil, 11), isReached({ ...seuil, sens: 'hausse' }, 11), isReached(seuil, null)]).toEqual([true, false, true, false])
  })

  it('rapporte la plus-value aux sommes investies', () => {
    const line = (prixAchat: number, cours: number | null) => ({ placement: 'a', valeur: 'b', symbole: 'c', nombre: 1, prixAchat, cours, heure: null, dividende: null, seuil: null })
    // +100 % sur 10 €, 0 % sur 90 € : +10 %, pas la moyenne de 50 %.
    expect(totalGain([line(10, 20), line(90, 90), line(500, null)])).toEqual({ achat: 100, valeur: 110, ecart: 10, pct: 10 })
  })
})

describe('taux de rendement sur la courbe', () => {
  it("place chaque trait en fin d'année, et l'année en cours à la dernière cotation", () => {
    const weeks = ['2024-01-01', '2024-06-03', '2024-12-30', '2025-06-02', '2025-12-29', '2026-06-01', '2026-12-21']
    const history = weeks.map((semaine) => ({ semaine, valeur: 1 }))
    const year = (annee: number) => ({ annee, taux: 1, enCours: annee === 2026 })
    // 2023 finit avant la courbe : aucun trait.
    expect(yearMarks(history, [2023, 2024, 2025, 2026].map(year)).map(({ annee, semaine }) => [annee, semaine])).toEqual([
      [2024, '2024-12-30'],
      [2025, '2025-12-29'],
      [2026, '2026-12-21'],
    ])
  })
})

describe('rappel des relevés', () => {
  it('attend un mois après le dernier relevé, et tout de suite sans relevé', () => {
    const item = (nom: string, prochain: string | null) => ({ id: 'per' as const, nom, support: '', releves: [], rendement: { annees: [], moyen: null }, prochain })
    const items = [item('jamais', null), item('dû', '2027-01-26'), item('à jour', '2027-01-27')]
    expect(dueInvestments(items, '2027-01-26').map(({ nom }) => nom)).toEqual(['jamais', 'dû'])
  })
})
