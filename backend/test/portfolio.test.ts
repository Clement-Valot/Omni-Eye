import { describe, expect, it } from 'vitest'
import { dividendOf } from '../src/lib/dividends'
import { internalRate, portfolioReturns } from '../src/lib/performance'
import { valuePortfolio } from '../src/lib/portfolio'
import { parseQuote, weekOf, type Quote } from '../src/lib/quotes'

const seconds = (iso: string) => Date.parse(iso) / 1000
const position = (symbole: string, nombre: number) => ({ placement: 'PEA', valeur: symbole, symbole, nombre, prixAchat: 10 })
const quote = (devise: string, cours: number, semaines: Quote['semaines']): Quote => ({ devise, cours, heure: '2026-12-24T13:05:00.000Z', semaines, annees: [], dividendes: [] })
const NOW = new Date('2026-12-24T13:05:00Z')
const TODAY = '2026-12-24'

describe('cours de bourse', () => {
  it('réunit les places dans la même semaine', () => {
    // Lundi 21 décembre : minuit à Paris, minuit à New York, puis vendredi 25 au soir.
    for (const time of ['2026-12-20T23:00:00Z', '2026-12-21T05:00:00Z', '2026-12-25T21:00:00Z']) {
      expect(weekOf(seconds(time))).toBe('2026-12-21')
    }
  })

  it('lit la réponse, ses trous et les pence', () => {
    const payload = {
      chart: {
        result: [{
          meta: { currency: 'GBp', regularMarketPrice: 250, regularMarketTime: seconds('2026-12-24T12:30:00Z'), symbol: 'X.L' },
          timestamp: [seconds('2026-12-07T00:00:00Z'), seconds('2026-12-14T00:00:00Z'), seconds('2026-12-24T12:30:00Z')],
          indicators: { quote: [{ close: [200, null, 250] }] },
          events: { dividends: { b: { date: seconds('2026-06-04T07:00:00Z'), amount: 30 }, a: { date: seconds('2025-12-04T08:00:00Z'), amount: 20 } } },
        }],
        error: null,
      },
    }
    expect(parseQuote(payload, NOW)).toEqual({
      devise: 'GBP',
      cours: 2.5,
      heure: '2026-12-24T12:30:00.000Z',
      semaines: [['2026-12-07', 2], ['2026-12-21', 2.5]],
      annees: [],
      dividendes: [['2025-12-04', 0.2], ['2026-06-04', 0.3]],
    })
    // Une semaine à cheval sur deux années ne clôture pas la première.
    const { annees } = parseQuote(payload, new Date('2027-03-01T00:00:00Z'))
    expect(annees).toEqual([[2026, 2.5]])
    expect(() => parseQuote({ chart: { result: null, error: { code: 'Not Found' } } }, NOW)).toThrow('Réponse inattendue')
  })

  it('convertit en euros et commence quand toutes les valeurs cotent', () => {
    const quotes = new Map([
      ['A.PA', quote('EUR', 12, [['2026-12-07', 10], ['2026-12-14', 11], ['2026-12-21', 12]])],
      ['B', quote('USD', 24, [['2026-12-14', 22], ['2026-12-21', 24]])],
      ['EURUSD=X', quote('USD', 1.2, [['2026-12-07', 1], ['2026-12-14', 1.1], ['2026-12-21', 1.2]])],
    ])
    const { lignes, historique } = valuePortfolio([position('A.PA', 1), position('B', 2), position('C', 5)], quotes, TODAY)
    expect(lignes.map(({ cours }) => cours)).toEqual([12, 20, null])
    expect(historique).toEqual([{ semaine: '2026-12-14', valeur: 51 }, { semaine: '2026-12-21', valeur: 52 }])
  })
})

describe('dividendes', () => {
  const paid = (...dates: string[]) => dividendOf({ ...quote('USD', 100, []), dividendes: dates.map((date) => [date, 2]) }, 2, TODAY)

  it('déduit la fréquence des écarts et le total d’une année', () => {
    expect(paid('2025-05-20', '2025-12-02', '2026-05-19', '2026-12-01')).toEqual({ parAction: 2, rendement: 4, frequence: 'semestriel', dernier: '2026-12-01' })
    expect(paid('2025-12-24', '2026-03-25', '2026-06-24', '2026-09-23', '2026-12-23')?.parAction).toBe(4)
    expect(paid('2025-05-20', '2026-05-19')?.frequence).toBe('annuel')
    // Un acompte ajouté récemment : le rythme change.
    expect(paid('2024-05-27', '2025-05-26', '2025-10-07', '2026-05-26', '2026-10-05')?.frequence).toBe('semestriel')
  })

  it('oublie un dividende supprimé', () => {
    expect(paid('2024-05-20', '2025-05-19')).toBeNull()
    expect(paid()).toBeNull()
  })
})

describe('taux de rendement interne', () => {
  it('tient compte des dates', () => {
    const flows = [{ date: '2025-01-01', montant: -100 }, { date: '2026-01-01', montant: -100 }, { date: '2027-01-01', montant: 231 }]
    expect(internalRate(flows, '2027-01-01', 365)).toBeCloseTo(0.1, 6)
    expect(internalRate([{ date: '2026-01-01', montant: 5 }], TODAY, 365)).toBeNull()
  })

  const held: Quote = {
    ...quote('EUR', 132, []),
    annees: [[2022, 80], [2023, 100], [2024, 110], [2025, 120]],
    dividendes: [['2025-12-31', 6]],
  }
  const quotes = new Map([['A', held]])

  it('donne chaque année, dividendes compris', () => {
    const { annees, moyen, sansDate } = portfolioReturns([position('A', 3)], quotes, TODAY)
    expect(annees.map(({ annee, taux, enCours }) => [annee, Math.round(taux * 10) / 10, enCours])).toEqual([
      [2024, 10, false],
      [2025, 14.5, false], // (120 + 6) / 110
      [2026, 10, true],
    ])
    expect([moyen, sansDate]).toEqual([null, 1])
  })

  it("part du prix payé quand la date d'achat est connue", () => {
    const { annees, moyen, sansDate } = portfolioReturns([{ ...position('A', 3), prixAchat: 100, dateAchat: '2025-12-24' }], quotes, TODAY)
    expect(annees.map(({ annee, taux }) => [annee, Math.round(taux)])).toEqual([[2025, 26], [2026, 10]])
    expect(moyen).toBeCloseTo(40.4, 1) // 38 % de gain, dont 6 reçus dès la première semaine
    expect(sansDate).toBe(0)
    // Achat plus ancien que les dividendes connus : pas de moyenne trompeuse.
    expect(portfolioReturns([{ ...position('A', 3), dateAchat: '2014-01-02' }], quotes, TODAY).moyen).toBeNull()
  })
})
