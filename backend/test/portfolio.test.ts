import { describe, expect, it } from 'vitest'
import { valuePortfolio } from '../src/lib/portfolio'
import { parseQuote, weekOf, type Quote } from '../src/lib/quotes'

const seconds = (iso: string) => Date.parse(iso) / 1000
const position = (symbole: string, nombre: number) => ({ placement: 'PEA', valeur: symbole, symbole, nombre, prixAchat: 10 })
const quote = (devise: string, cours: number, semaines: Quote['semaines']): Quote => ({ devise, cours, heure: '2026-12-24T13:05:00.000Z', semaines })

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
        }],
        error: null,
      },
    }
    expect(parseQuote(payload)).toEqual({ devise: 'GBP', cours: 2.5, heure: '2026-12-24T12:30:00.000Z', semaines: [['2026-12-07', 2], ['2026-12-21', 2.5]] })
    expect(() => parseQuote({ chart: { result: null, error: { code: 'Not Found' } } })).toThrow('Réponse inattendue')
  })

  it('convertit en euros et commence quand toutes les valeurs cotent', () => {
    const quotes = new Map([
      ['A.PA', quote('EUR', 12, [['2026-12-07', 10], ['2026-12-14', 11], ['2026-12-21', 12]])],
      ['B', quote('USD', 24, [['2026-12-14', 22], ['2026-12-21', 24]])],
      ['EURUSD=X', quote('USD', 1.2, [['2026-12-07', 1], ['2026-12-14', 1.1], ['2026-12-21', 1.2]])],
    ])
    const { lignes, historique } = valuePortfolio([position('A.PA', 1), position('B', 2), position('C', 5)], quotes)
    expect(lignes.map(({ cours }) => cours)).toEqual([12, 20, null])
    expect(historique).toEqual([{ semaine: '2026-12-14', valeur: 51 }, { semaine: '2026-12-21', valeur: 52 }])
  })
})
