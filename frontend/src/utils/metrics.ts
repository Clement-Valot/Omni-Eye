// frontend/src/utils/metrics.ts
//
// Lecture défensive des metrics d'une entrée existante pour pré-remplir un
// formulaire d'édition (Record<string, unknown> côté API).
import type { Entry } from '@/types'

type Metrics = Entry['metrics'] | undefined

export function metricString(metrics: Metrics, key: string, fallback = ''): string {
  const value = metrics?.[key]
  return typeof value === 'string' ? value : fallback
}

// Valeur numérique en chaîne de saisie ('' si absente).
export function metricInput(metrics: Metrics, key: string): string {
  const value = metrics?.[key]
  return typeof value === 'number' ? String(value) : ''
}

export function metricNumber(metrics: Metrics, key: string, fallback: number): number {
  const value = metrics?.[key]
  return typeof value === 'number' ? value : fallback
}

export function metricBoolean(metrics: Metrics, key: string): boolean {
  return metrics?.[key] === true
}
