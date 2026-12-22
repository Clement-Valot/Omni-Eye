// frontend/src/utils/health.ts
import type { Entry } from '@/types'
import { formatNumber } from './format'

type Part = [key: string, format: (value: number) => string]

const MAIN: Part[] = [
  ['sleepHours', (v) => `${formatNumber(v)} h de sommeil`],
  ['weightKg', (v) => `${formatNumber(v)} kg`],
  ['bodyFatPct', (v) => `${formatNumber(v)} % de masse grasse`],
  ['steps', (v) => `${formatNumber(v)} pas`],
]

const DETAILS: Part[] = [
  ['bodyBatteryMax', (v) => `body battery ${formatNumber(v)}`],
  ['stress', (v) => `stress ${formatNumber(v)}`],
  ['restingHr', (v) => `${formatNumber(v)} bpm au repos`],
  ['caloriesBurned', (v) => `${formatNumber(v)} kcal`],
  ['intensityMinutes', (v) => `${formatNumber(v)} min intensives`],
]

function join(metrics: Entry['metrics'], parts: Part[]): string {
  return parts
    .flatMap(([key, format]) => {
      const value = metrics[key]
      return typeof value === 'number' ? [format(value)] : []
    })
    .join(' · ')
}

// '' si aucune de ces mesures n'est présente.
export const healthSummary = (metrics: Entry['metrics']): string => join(metrics, MAIN)
export const healthDetails = (metrics: Entry['metrics']): string => join(metrics, DETAILS)
