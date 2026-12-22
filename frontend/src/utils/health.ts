// frontend/src/utils/health.ts
import type { Entry } from '@/types'
import { formatNumber } from './format'

const PARTS: [key: string, format: (value: number) => string][] = [
  ['sleepHours', (v) => `${formatNumber(v)} h de sommeil`],
  ['weightKg', (v) => `${formatNumber(v)} kg`],
  ['bodyFatPct', (v) => `${formatNumber(v)} % de masse grasse`],
  ['steps', (v) => `${formatNumber(v)} pas`],
  ['restingHr', (v) => `${formatNumber(v)} bpm au repos`],
]

// Mesures présentes d'une journée de santé, '' s'il n'y en a aucune.
export function healthSummary(metrics: Entry['metrics']): string {
  return PARTS.flatMap(([key, format]) => {
    const value = metrics[key]
    return typeof value === 'number' ? [format(value)] : []
  }).join(' · ')
}
