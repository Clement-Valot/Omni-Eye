import { describe, expect, it } from 'vitest'
import { categoryColor } from '@/components/charts/categoryColors'
import { hasData, trimStart, incomeSlices, wealthSeries } from '@/components/charts/series'
import { timelineLanes } from '@/utils/timeline'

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
        [
          { date: '2026-12-02T00:00:00.000Z', amount: -10, currency: 'EUR', recurrente: true },
          { date: '2026-12-02T00:00:00.000Z', amount: -2, currency: 'EUR', recurrente: false },
        ],
      ),
    ).toEqual([
      {
        currency: 'EUR',
        points: [
          { period: '2026-12-02', wealth: null, spending: 12, operations: 2, recurring: 1 },
          { period: '2026-12-03', wealth: 100, spending: 0, operations: 0, recurring: 0 },
        ],
      },
    ])
  })
})

describe('frise et revenus', () => {
  it("n'empile pas deux étiquettes au même endroit et garde la fin du mois dans la frise", () => {
    const due = (jour: number) => ({ nom: 'x', montant: 1, devise: 'EUR', categorie: null, jour, derniere: '', prochaine: '' })
    expect(timelineLanes([due(1), due(3), due(6), due(30)]).map(({ start, lane }) => [start, lane])).toEqual([
      [1, 0],
      [3, 1],
      [6, 0],
      [27, 0],
    ])
  })

  it('regroupe les petites sources de revenus', () => {
    const slices = incomeSlices(Array.from({ length: 9 }, (_, i) => ({ nom: `s${i}`, cle: `k${i}`, montant: 10 - i })))
    expect(slices).toHaveLength(8)
    expect(slices[7]).toMatchObject({ name: 'Autres rentrées', value: 5, cles: ['k7', 'k8'] })
    expect(new Set(slices.map(({ color }) => color.fill)).size).toBe(8)
  })
})

describe('couleurs des catégories', () => {
  it('suit les domaines et reste unique', () => {
    const names = ['Courses', 'Restaurants', 'Shopping', 'Logement', 'Loisirs', 'Transport', 'Santé', 'Soins', 'Formation', 'Investissement', 'Sport', 'Impôts', 'Cadeaux', 'Divers', 'Chat']
    expect(new Set(names.map((name) => categoryColor(name, names).fill)).size).toBe(names.length)
    expect(categoryColor('Cadeau', names)).toEqual(categoryColor('Cadeaux', names))
  })
})
