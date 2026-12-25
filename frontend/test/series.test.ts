import { describe, expect, it } from 'vitest'
import { hasData, trimStart, wealthSeries } from '@/components/charts/series'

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

describe('patrimoine et dépenses', () => {
  it('réunit les deux séries par devise, à partir du premier jour connu', () => {
    const day = (n: number, totals: Record<string, number>) => ({ period: `2026-12-0${n}`, totals })
    expect(
      wealthSeries(
        [day(1, {}), day(2, {}), day(3, { EUR: 100 })],
        [day(1, {}), day(2, { EUR: 12 }), day(3, {})],
      ),
    ).toEqual([
      {
        currency: 'EUR',
        points: [
          { period: '2026-12-02', wealth: null, spending: 12 },
          { period: '2026-12-03', wealth: 100, spending: 0 },
        ],
      },
    ])
  })
})
