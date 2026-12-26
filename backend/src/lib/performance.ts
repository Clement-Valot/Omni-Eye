// backend/src/lib/performance.ts
//
// Taux de rendement interne : le taux qui explique la valeur finale à partir
// des sommes placées, de leurs dates et des dividendes reçus.
import type { Position } from '../types/portfolio'
import { rateSymbol } from './portfolio'
import type { Quote } from './quotes'

const DAY_MS = 86_400_000
const YEAR_DAYS = 365.25
const MAX_YEARS = 10
// Sans date d'achat, la ligne est supposée détenue depuis le début de la courbe.
const UNDATED_YEARS = 3

export interface PortfolioReturns {
  annees: Array<{ annee: number; taux: number; enCours: boolean }> // taux en %, sur la période et non annualisé
  moyen: number | null // % par an depuis les achats ; null s'il manque une date, un an de recul ou des dividendes
  sansDate: number // lignes sans date d'achat
}

interface Flow {
  date: string
  montant: number // négatif : somme placée ; positif : somme reçue
}

const days = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / DAY_MS

// Taux par période de `length` jours. null si rien n'a été placé.
export function internalRate(flows: Flow[], end: string, length: number): number | null {
  if (!flows.some(({ montant }) => montant < 0)) return null
  const balance = (rate: number): number =>
    flows.reduce((sum, { date, montant }) => sum + montant * (1 + rate) ** (days(date, end) / length), 0)
  let low = -0.9999
  let high = 100
  for (let step = 0; step < 100; step += 1) {
    const middle = (low + high) / 2
    if (balance(middle) > 0) low = middle
    else high = middle
  }
  return low
}

export function portfolioReturns(positions: Position[], quotes: Map<string, Quote>, today: string): PortfolioReturns {
  const currentYear = Number(today.slice(0, 4))
  const held = positions.flatMap((position) => {
    const quote = quotes.get(position.symbole)
    const rate = quote && quote.devise !== 'EUR' ? quotes.get(rateSymbol(quote.devise)) : undefined
    if (!quote || (quote.devise !== 'EUR' && !rate)) return []
    const yearly = new Map(quote.annees)
    const yearlyRate = new Map(rate?.annees)
    const closeOf = (year: number): number | undefined => {
      const change = rate ? yearlyRate.get(year) : 1
      const close = yearly.get(year)
      return close === undefined || change === undefined ? undefined : close / change
    }
    const rateAt = (date: string): number =>
      rate ? (rate.semaines.filter(([week]) => week <= date).pop()?.[1] ?? yearlyRate.get(Number(date.slice(0, 4))) ?? rate.cours) : 1
    return [{
      ...position,
      closeOf,
      cours: quote.cours / (rate?.cours ?? 1),
      dividendes: quote.dividendes.map(([date, montant]): Flow => ({ date, montant: (position.nombre * montant) / rateAt(date) })),
    }]
  })

  // Acheté le jour du détachement : pas de dividende.
  const received = (dividends: Flow[], after: string, until: string): Flow[] =>
    dividends.filter(({ date }) => date > after && date <= until)

  const firstYear = Math.max(
    currentYear - MAX_YEARS + 1,
    Math.min(...held.map(({ dateAchat }) => (dateAchat ? Number(dateAchat.slice(0, 4)) : currentYear - UNDATED_YEARS + 1))),
  )
  const annees: PortfolioReturns['annees'] = []
  for (let year = firstYear; year <= currentYear; year += 1) {
    const enCours = year === currentYear
    const opening = `${year - 1}-12-31`
    const end = enCours ? today : `${year}-12-31`
    const flows = held.flatMap(({ nombre, prixAchat, dateAchat, closeOf, cours, dividendes }): Flow[] => {
      if (dateAchat ? dateAchat >= end : year <= currentYear - UNDATED_YEARS) return []
      const isBoughtThisYear = dateAchat !== undefined && dateAchat > opening
      const start = isBoughtThisYear ? dateAchat : opening
      const price = isBoughtThisYear ? prixAchat : closeOf(year - 1)
      const last = enCours ? cours : closeOf(year)
      if (price === undefined || last === undefined) return []
      return [{ date: start, montant: -nombre * price }, ...received(dividendes, start, end), { date: end, montant: nombre * last }]
    })
    const start = flows.map(({ date }) => date).sort()[0]
    const taux = start && start < end ? internalRate(flows, end, days(start, end)) : null
    if (taux !== null) annees.push({ annee: year, taux: taux * 100, enCours })
  }

  const sansDate = positions.filter(({ dateAchat }) => !dateAchat).length
  const purchases = held.flatMap(({ dateAchat }) => dateAchat ?? []).sort()
  let moyen: number | null = null
  // Une ligne sans cours fausserait le total, comme un achat
  // plus ancien que les dividendes connus : pas de moyenne.
  const heldDays = purchases[0] ? days(purchases[0], today) : 0
  if (sansDate === 0 && held.length === positions.length && heldDays >= 365 && heldDays <= MAX_YEARS * 365) {
    const flows = held.flatMap(({ nombre, prixAchat, dateAchat, cours, dividendes }): Flow[] => [
      { date: dateAchat!, montant: -nombre * prixAchat },
      ...received(dividendes, dateAchat!, today),
      { date: today, montant: nombre * cours },
    ])
    const taux = internalRate(flows, today, YEAR_DAYS)
    moyen = taux === null ? null : taux * 100
  }
  return { annees, moyen, sansDate }
}
