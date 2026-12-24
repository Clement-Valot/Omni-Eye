import { describe, expect, it } from 'vitest'
import { hasData, trimStart } from '@/components/charts/series'

const series = (...values: (number | null)[]) => values.map((value, i) => ({ period: `2026-0${i + 1}-01`, value }))

describe('séries', () => {
  it('garde un vrai zéro dans une courbe de niveau', () => {
    expect(trimStart(series(null, 0, 5), 'line')).toHaveLength(2)
    expect(hasData(series(null, 0), 'line')).toBe(true)
    expect(hasData(series(null, null), 'line')).toBe(false)
  })

  it('coupe les zéros de remplissage dans des barres', () => {
    expect(trimStart(series(0, 0, 5, 0), 'bar')).toHaveLength(2)
    expect(hasData(series(0, 0), 'bar')).toBe(false)
  })
})
