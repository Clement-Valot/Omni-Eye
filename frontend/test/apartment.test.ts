import { describe, expect, it } from 'vitest'
import type { RecurringExpense, Furnishing, SpendingOperation, Todo } from '@/types'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { housingMonth, housingMonths } from '@/utils/housing'
import { estimateLabel, nearestPurchaseDay, purchaseDays, purchasesByType, remainingToBuy } from '@/utils/furnishings'
import { roomsOf, toLink } from '@/utils/todos'

describe('tâches ménagères', () => {
  it('décrit la fréquence', () => {
    expect(frequencyLabel({ nombre: 1, unite: 'semaine' })).toBe('Toutes les semaines')
    expect(frequencyLabel({ nombre: 6, unite: 'mois' })).toBe('Tous les 6 mois')
    expect(frequencyLabel({ nombre: 2, unite: 'annee' })).toBe('Tous les 2 ans')
  })

  it("décrit l'échéance", () => {
    const today = new Date(2026, 11, 26)
    expect(dueLabel({ unite: 'mois', prochaine: null }, today)).toBe('Jamais faite')
    expect(dueLabel({ unite: 'mois', prochaine: '2026-12-26' }, today)).toBe("Aujourd'hui")
    expect(dueLabel({ unite: 'mois', prochaine: '2026-12-25' }, today)).toBe('En retard de 1 jour')
    expect(dueLabel({ unite: 'mois', prochaine: '2027-01-08' }, today)).toBe('Le 8 janvier')
  })
})

describe("dépenses de l'appartement", () => {
  const operation = (date: string, amount: number, changes: Partial<SpendingOperation> = {}) =>
    ({ id: date + amount, date, amount, currency: 'EUR', category: 'Logement', recurrente: false, ...changes }) as SpendingOperation
  const expense = (prochaine: string, categorie = 'Logement') => ({ nom: 'X', montant: 40, devise: 'EUR', categorie, prochaine }) as RecurringExpense
  const operations = [
    operation('2026-12-07', -900, { recurrente: true }),
    operation('2026-12-05', -30),
    operation('2026-12-05', -12, { category: 'Courses' }),
    operation('2026-10-05', -50),
  ]

  it('sépare fixes et variables, et ajoute les prélèvements à venir du mois en cours', () => {
    const recurring = [expense('2026-12-28'), expense('2027-01-07'), expense('2026-12-29', 'Loisirs')]
    const december = housingMonth(operations, recurring, '2026-12', '2026-12-26')
    expect([december.totalFixes, december.totalAVenir, december.totalVariables]).toEqual([900, 40, 30])
    expect(housingMonth(operations, recurring, '2026-10', '2026-12-26')).toMatchObject({ totalAVenir: 0, totalVariables: 50 })
  })

  it('garde le mois en cours même sans dépense', () => {
    expect(housingMonths(operations, '2027-01-02')).toEqual(['2027-01', '2026-12', '2026-10'])
  })
})

describe('travaux et achats', () => {
  const todo = (id: string, piece: string) => ({ id, piece, texte: id }) as Todo

  it("groupe par pièce, dans l'ordre d'apparition", () => {
    const rooms = roomsOf([todo('a', 'Cuisine'), todo('b', 'Bureau'), todo('c', 'Cuisine')])
    expect(rooms.map(({ piece, todos }) => [piece, todos.map(({ id }) => id)])).toEqual([['Cuisine', ['a', 'c']], ['Bureau', ['b']]])
  })

  it('complète une adresse saisie sans protocole', () => {
    expect([toLink(' '), toLink('magasin.test/x'), toLink('http://a.test')]).toEqual([null, 'https://magasin.test/x', 'http://a.test'])
  })
})

describe('ameublement', () => {
  const item = (id: string, changes: Partial<Furnishing>): Furnishing => ({
    id, nom: id, type: 'Meuble', priorite: null, detail: null, prixMin: null, prixMax: null, prix: null, date: null, lien: null, achete: true, ...changes,
  })

  it('range les achats par type, du plus coûteux au moins coûteux, récents en tête', () => {
    const groups = purchasesByType([
      item('a', { type: 'Déco', prix: 10 }),
      item('b', { prix: 100 }),
      item('c', { prix: 50, date: '2026-03-01' }),
      item('d', { achete: false, prixMin: 5 }),
    ])
    expect(groups.map(({ type, total, items }) => [type, total, items.map(({ id }) => id)])).toEqual([['Meuble', 150, ['c', 'b']], ['Déco', 10, ['a']]])
  })

  it('cumule les achats jour par jour, en gardant ceux d\'avant la période', () => {
    const items = [
      item('a', { prix: 100, date: '2026-03-01' }),
      item('b', { prix: 20, date: '2026-03-04' }),
      item('c', { date: '2026-03-04' }),
      item('d', { prix: 7 }),
      item('e', { achete: false, prix: null }),
    ]
    const points = (from: string) =>
      purchaseDays(items, from, '2026-03-05').map(({ period, cumulative, spending, purchases }) => [period.slice(8), cumulative, spending, purchases])
    expect(points('2026-03-03')).toEqual([['03', 100, 0, 0], ['04', 120, 20, 2], ['05', 120, 0, 0]])
    expect(points('')[0]).toEqual(['28', 0, 0, 0])
    expect(purchaseDays([item('d', {})], '', '2026-03-05')).toEqual([])
  })

  it('arrondit la courbe sans la faire baisser ni changer le total', () => {
    const items = [item('a', { prix: 100, date: '2026-01-10' }), item('b', { prix: 900, date: '2026-06-10' }), item('c', { prix: 50, date: '2026-12-30' })]
    const curve = purchaseDays(items, '', '2026-12-31').map((day) => day.curve)
    const steps = curve.slice(1).map((value, index) => value - curve[index])
    expect([curve[0], curve[curve.length - 1]]).toEqual([0, 1050])
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(-1e-9)
    expect(Math.max(...steps)).toBeLessThan(100)
  })

  it('retrouve l\'achat le plus proche du jour visé sur une longue période', () => {
    const items = [item('a', { prix: 1, date: '2026-01-01' }), item('b', { prix: 1, date: '2026-06-10' })]
    const nearest = (from: string, period: string) => nearestPurchaseDay(purchaseDays(items, from, '2026-12-31'), period)?.period
    expect([nearest('', '2026-06-13'), nearest('', '2026-06-08'), nearest('', '2026-08-01')]).toEqual(['2026-06-10', '2026-06-10', '2026-08-01'])
    expect(nearest('2026-12-01', '2026-12-05')).toBe('2026-12-05')
  })

  it('trie ce qui reste par priorité et affiche une estimation', () => {
    const rest = remainingToBuy([item('a', { achete: false }), item('b', { achete: false, priorite: 4 }), item('c', { achete: false, priorite: 1 }), item('d', {})])
    expect(rest.map(({ id }) => id)).toEqual(['c', 'b', 'a'])
    const label = (prixMin: number | null, prixMax: number | null) => estimateLabel({ prixMin, prixMax }, String)
    expect([label(5, 10), label(5, 5), label(null, 7), label(null, null)]).toEqual(['5 à 10', 'environ 5', 'environ 7', ''])
  })
})
