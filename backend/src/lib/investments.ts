// backend/src/lib/investments.ts
//
// Placements sans connexion possible, suivis par relevés saisis à la main.
import { internalRate, type PortfolioReturns } from './performance'

export const INVESTMENT_IDS = ['scpi', 'per', 'assurance_vie'] as const
export type InvestmentId = (typeof INVESTMENT_IDS)[number]

export const INVESTMENTS: Record<InvestmentId, { nom: string; support: string }> = {
  scpi: { nom: 'SCPI', support: 'Iroko Zen' },
  per: { nom: 'PER', support: 'Placement Direct' },
  assurance_vie: { nom: 'Assurance vie', support: 'Linxea, Generali Vie' },
}

export interface Statement {
  date: string
  valeur: number
  verse: number | null // total versé depuis l'ouverture, repris du relevé précédent s'il n'a pas été ressaisi
  revenus: number // reçus depuis le relevé précédent, hors réinvestissement
}

export type StoredStatements = Record<string, { valeur: number; verse?: number; revenus?: number }>

export interface Investment {
  id: InvestmentId
  nom: string
  support: string
  releves: Statement[] // du plus ancien au plus récent
  rendement: Pick<PortfolioReturns, 'annees' | 'moyen'>
  prochain: string | null // date du prochain relevé ; null : aucun relevé
}

const DAY_MS = 86_400_000
const days = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / DAY_MS

export function orderStatements(stored: StoredStatements): Statement[] {
  let verse: number | null = null
  return Object.entries(stored)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, statement]) => {
      verse = statement.verse ?? verse
      return { date, valeur: statement.valeur, verse, revenus: statement.revenus ?? 0 }
    })
}

// Même jour le mois suivant, ramené au dernier jour des mois courts.
export function nextStatement(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

// Taux entre deux relevés. Un versement est daté du relevé où il apparaît.
function rateBetween(statements: Statement[], length: number): number | null {
  const last = statements[statements.length - 1]
  const flows = statements.map(({ date, valeur, verse, revenus }, index) => {
    if (index === 0) return { date, montant: -valeur }
    const before = statements[index - 1].verse
    return { date, montant: revenus - (verse === null || before === null ? 0 : verse - before) }
  })
  return internalRate([...flows, { date: last.date, montant: last.valeur }], last.date, length)
}

export function investmentReturns(statements: Statement[], today: string): Investment['rendement'] {
  if (statements.length < 2) return { annees: [], moyen: null }
  const first = statements[0].date
  const last = statements[statements.length - 1].date
  const annees: PortfolioReturns['annees'] = []
  for (let year = Number(first.slice(0, 4)); year <= Number(last.slice(0, 4)); year += 1) {
    const opening = Math.max(0, statements.filter(({ date }) => date < `${year}-01-01`).length - 1)
    const held = statements.slice(opening).filter(({ date }) => date <= `${year}-12-31`)
    // Sans relevé dans l'année, rien à mesurer.
    if (held.length < 2) continue
    const taux = rateBetween(held, days(held[0].date, held[held.length - 1].date))
    if (taux !== null) annees.push({ annee: year, taux: taux * 100, enCours: year === Number(today.slice(0, 4)) })
  }
  const moyen = days(first, last) >= 365 ? rateBetween(statements, 365.25) : null
  return { annees, moyen: moyen === null ? null : moyen * 100 }
}
