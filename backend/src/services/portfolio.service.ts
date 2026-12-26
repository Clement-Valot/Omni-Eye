// backend/src/services/portfolio.service.ts
//
// Actions détenues, saisies par l'utilisateur, et leurs cours. Même dette que
// les agents : rangé dans `integrations.state` pour éviter une migration. Deux
// lignes, pour qu'un rafraîchissement des cours n'écrase pas une saisie.
import type { Prisma } from '../generated/prisma/client'
import { portfolioReturns, type PortfolioReturns } from '../lib/performance'
import { valuePortfolio, rateSymbol, type PortfolioLine, type PortfolioPoint } from '../lib/portfolio'
import { db } from '../lib/prisma'
import { fetchQuote, type Quote } from '../lib/quotes'
import type { Position } from '../types/portfolio'
import type { SellThreshold } from '../agents/registry'

export const PORTFOLIO_PROVIDERS = ['portfolio', 'portfolio_quotes', 'portfolio_thresholds']
const [POSITIONS, QUOTES, THRESHOLDS] = PORTFOLIO_PROVIDERS
const MAX_AGE_MS = 5 * 60_000

interface CachedQuote {
  essai: string // dernière demande, réussie ou non : pas d'insistance si la source refuse
  quote: Quote | null
}

interface PublishedThresholds {
  publieLe: string
  seuils: SellThreshold[]
}

export type Threshold = Omit<SellThreshold, 'symbole'> & { publieLe: string }

export interface Portfolio {
  lignes: Array<PortfolioLine & { seuil: Threshold | null }>
  historique: PortfolioPoint[]
  rendement: PortfolioReturns
  erreur: string | null // dernier rafraîchissement incomplet
}

async function read<T>(userId: string, provider: string): Promise<T | null> {
  const row = await db().integration.findUnique({
    where: { userId_provider: { userId, provider } },
    select: { state: true },
  })
  return (row?.state as T | null | undefined) ?? null
}

async function write(userId: string, provider: string, content: object): Promise<void> {
  const state = content as Prisma.InputJsonValue
  await db().integration.upsert({
    where: { userId_provider: { userId, provider } },
    create: { userId, provider, accountLabel: 'Bourse', encryptedCredentials: '', state },
    update: { state },
  })
}

export const portfolioService = {
  async save(userId: string, positions: Position[]): Promise<void> {
    await write(userId, POSITIONS, { positions })
  },

  // Seuils proposés par Gauthiériche. Renvoie les symboles non détenus, écartés.
  async saveThresholds(userId: string, thresholds: SellThreshold[], now = new Date()): Promise<string[]> {
    const positions = (await read<{ positions: Position[] }>(userId, POSITIONS))?.positions ?? []
    const held = new Set(positions.map(({ symbole }) => symbole))
    const content: PublishedThresholds = { publieLe: now.toISOString(), seuils: thresholds.filter(({ symbole }) => held.has(symbole)) }
    await write(userId, THRESHOLDS, content)
    return thresholds.map(({ symbole }) => symbole).filter((symbole) => !held.has(symbole))
  },

  async get(userId: string, now = new Date()): Promise<Portfolio> {
    const positions = (await read<{ positions: Position[] }>(userId, POSITIONS))?.positions ?? []
    if (positions.length === 0) return { lignes: [], historique: [], rendement: { annees: [], moyen: null, sansDate: 0 }, erreur: null }

    const cache = (await read<Record<string, CachedQuote>>(userId, QUOTES)) ?? {}
    // Cours enregistrés avant le suivi des dividendes : à redemander, mais encore affichables.
    for (const entry of Object.values(cache)) {
      if (!entry.quote || entry.quote.dividendes) continue
      entry.quote = { ...entry.quote, annees: [], dividendes: [] }
      entry.essai = new Date(0).toISOString()
    }
    let refreshed = false
    let erreur: string | null = null
    const refresh = async (symbols: string[]): Promise<void> => {
      const due = [...new Set(symbols)].filter(
        (symbol) => !cache[symbol] || now.getTime() - Date.parse(cache[symbol].essai) >= MAX_AGE_MS,
      )
      if (due.length > 0) refreshed = true
      await Promise.all(
        due.map(async (symbol) => {
          try {
            cache[symbol] = { essai: now.toISOString(), quote: await fetchQuote(symbol, now) }
          } catch (err) {
            // Le dernier cours connu reste affiché, avec sa date.
            cache[symbol] = { essai: now.toISOString(), quote: cache[symbol]?.quote ?? null }
            erreur = err instanceof Error ? err.message : String(err)
            console.error(`[portfolio] ${symbol} : ${erreur}`)
          }
        }),
      )
    }

    const symbols = positions.map(({ symbole }) => symbole)
    await refresh(symbols)
    // Les devises ne sont connues qu'une fois les cours reçus.
    const currencies = symbols.flatMap((symbol) => cache[symbol].quote?.devise ?? []).filter((devise) => devise !== 'EUR')
    const rates = currencies.map(rateSymbol)
    await refresh(rates)

    const used = [...new Set([...symbols, ...rates])]
    if (refreshed) await write(userId, QUOTES, Object.fromEntries(used.map((symbol) => [symbol, cache[symbol]])))
    const quotes = new Map(used.flatMap((symbol) => (cache[symbol].quote ? [[symbol, cache[symbol].quote] as const] : [])))
    const today = now.toISOString().slice(0, 10)
    const { lignes, historique } = valuePortfolio(positions, quotes, today)
    const published = await read<PublishedThresholds>(userId, THRESHOLDS)
    const thresholds = new Map(published?.seuils.map(({ symbole, ...seuil }) => [symbole, { ...seuil, publieLe: published.publieLe }]))
    return {
      lignes: lignes.map((ligne) => ({ ...ligne, seuil: thresholds.get(ligne.symbole) ?? null })),
      historique,
      rendement: portfolioReturns(positions, quotes, today),
      erreur,
    }
  },
}
