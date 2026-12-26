// frontend/src/utils/portfolio.ts
import type { PortfolioLine, PortfolioPoint, PortfolioReturns, SellThreshold } from '@/types'

export interface Gain {
  achat: number
  valeur: number
  ecart: number
  pct: number
}

export function gainOf(achat: number, valeur: number): Gain {
  return { achat, valeur, ecart: valeur - achat, pct: achat > 0 ? ((valeur - achat) / achat) * 100 : 0 }
}

// Rapporté aux sommes investies : une moyenne des pourcentages donnerait autant
// de poids à une ligne de 10 € qu'à une de 2 000 €. Les valeurs sans cours sont
// laissées de côté des deux côtés du calcul.
export function totalGain(lines: PortfolioLine[]): Gain {
  let achat = 0
  let valeur = 0
  for (const { nombre, prixAchat, cours } of lines) {
    if (cours === null) continue
    achat += nombre * prixAchat
    valeur += nombre * cours
  }
  return gainOf(achat, valeur)
}

export function byPlacement(lines: PortfolioLine[]): Array<[string, PortfolioLine[]]> {
  const groups = new Map<string, PortfolioLine[]>()
  for (const line of lines) groups.set(line.placement, [...(groups.get(line.placement) ?? []), line])
  return [...groups]
}

export function isReached({ sens, prix }: SellThreshold, cours: number | null): boolean {
  if (cours === null) return false
  return sens === 'baisse' ? cours <= prix : cours >= prix
}

export type YearMark = PortfolioReturns['annees'][number] & { semaine: string }

// Trait de fin d'année sur la courbe, ou à la dernière cotation pour l'année en
// cours. Trop près du bord gauche, son étiquette serait coupée : pas de trait.
export function yearMarks(history: PortfolioPoint[], annees: PortfolioReturns['annees']): YearMark[] {
  return annees.flatMap((year) => {
    const index = year.enCours ? history.length - 1 : history.filter(({ semaine }) => semaine <= `${year.annee}-12-31`).length - 1
    return index < history.length / 10 ? [] : [{ ...year, semaine: history[index].semaine }]
  })
}
