import type { Quote } from './quotes'

const DAY_MS = 86_400_000
// Au-delà, le versement attendu n'est pas venu : dividende supprimé.
const MAX_SILENCE_DAYS = 430

const RHYTHMS = [
  { maxGap: 45, parAn: 12, frequence: 'mensuel' },
  { maxGap: 130, parAn: 4, frequence: 'trimestriel' },
  { maxGap: 270, parAn: 2, frequence: 'semestriel' },
  { maxGap: Infinity, parAn: 1, frequence: 'annuel' },
] as const

export interface Dividend {
  parAction: number // en euros, brut, sur les versements d'une année
  rendement: number // en pourcentage du cours actuel
  frequence: (typeof RHYTHMS)[number]['frequence']
  dernier: string // date de détachement
}

// Rythme lu dans les derniers écarts, et non dans un total sur douze mois :
// une date décalée de quelques jours y ferait compter un versement de trop.
export function dividendOf({ dividendes, cours }: Quote, rate: number, today: string): Dividend | null {
  const last = dividendes[dividendes.length - 1]
  if (!last || Date.parse(today) - Date.parse(last[0]) > MAX_SILENCE_DAYS * DAY_MS) return null
  const gaps = dividendes
    .slice(-4)
    .map(([date], index, dates) => (index === 0 ? 0 : (Date.parse(date) - Date.parse(dates[index - 1][0])) / DAY_MS))
    .slice(1)
    .sort((a, b) => a - b)
  const gap = gaps[Math.floor((gaps.length - 1) / 2)] ?? Infinity
  const { parAn, frequence } = RHYTHMS.find(({ maxGap }) => gap <= maxGap)!
  const yearly = dividendes.slice(-parAn).reduce((sum, [, amount]) => sum + amount, 0)
  return { parAction: yearly / rate, rendement: (yearly / cours) * 100, frequence, dernier: last[0] }
}
