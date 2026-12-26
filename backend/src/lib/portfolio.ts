// backend/src/lib/portfolio.ts
import type { Position } from '../types/portfolio'
import { dividendOf, type Dividend } from './dividends'
import type { Quote } from './quotes'

export interface PortfolioLine extends Position {
  cours: number | null // en euros, null : pas encore reçu
  heure: string | null
  dividende: Dividend | null // null : aucun versement connu
}

export interface PortfolioPoint {
  semaine: string // lundi
  valeur: number
}

export const rateSymbol = (devise: string): string => `EUR${devise}=X`

const cents = (value: number): number => Math.round(value * 100) / 100

// Valeur la plus récente à la date donnée, dans une série triée.
function readerOf(series: Quote['semaines']): (week: string) => number | undefined {
  let index = -1
  return (week) => {
    while (index + 1 < series.length && series[index + 1][0] <= week) index += 1
    return series[index]?.[1]
  }
}

// `quotes` contient les actions et, pour les devises étrangères, leur taux face à l'euro.
export function valuePortfolio(
  positions: Position[],
  quotes: Map<string, Quote>,
  today: string,
): { lignes: PortfolioLine[]; historique: PortfolioPoint[] } {
  const priced = positions.map((position) => {
    const quote = quotes.get(position.symbole)
    const rate = quote && quote.devise !== 'EUR' ? quotes.get(rateSymbol(quote.devise)) : undefined
    return { position, quote: quote && (quote.devise === 'EUR' || rate) ? quote : undefined, rate }
  })
  const lignes = priced.map(({ position, quote, rate }) => ({
    ...position,
    cours: quote ? quote.cours / (rate?.cours ?? 1) : null,
    heure: quote?.heure ?? null,
    dividende: quote ? dividendOf(quote, rate?.cours ?? 1, today) : null,
  }))

  // Quantités d'aujourd'hui à toutes les dates. La courbe commence quand
  // toutes les valeurs cotent : une introduction en bourse n'est pas un gain.
  const held = priced.flatMap(({ position, quote, rate }) =>
    quote ? [{ nombre: position.nombre, price: readerOf(quote.semaines), rate: rate && readerOf(rate.semaines) }] : [],
  )
  const weeks = [...new Set(priced.flatMap(({ quote }) => quote?.semaines.map(([week]) => week) ?? []))].sort()
  const historique = weeks.flatMap((semaine) => {
    // Lire chaque série avant de trier les manques : les lecteurs avancent ensemble.
    const values = held.map(({ nombre, price, rate }) => {
      const close = price(semaine)
      const change = rate ? rate(semaine) : 1
      return close === undefined || change === undefined ? undefined : (nombre * close) / change
    })
    if (values.some((value) => value === undefined)) return []
    return [{ semaine, valeur: cents(values.reduce<number>((sum, value) => sum + value!, 0)) }]
  })
  return { lignes, historique }
}
