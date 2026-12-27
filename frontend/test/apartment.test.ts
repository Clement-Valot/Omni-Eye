import { describe, expect, it } from 'vitest'
import type { RecurringExpense, Furnishing, SheetItem, SpendingOperation, Todo } from '@/types'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { housingMonths, housingPeriod, missingPurchases } from '@/utils/housing'
import { estimateLabel, nearestPurchaseDay, purchaseDays, purchasesByType, remainingToBuy } from '@/utils/furnishings'
import { eventsOf, periodLabel } from '@/utils/purchase'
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
    const december = housingPeriod(operations, [], recurring, { kind: 'mois', period: '2026-12', today: '2026-12-26' })
    expect([december.totalFixes, december.totalAVenir, december.totalVariables]).toEqual([900, 40, 30])
    expect(housingPeriod(operations, [], recurring, { kind: 'mois', period: '2026-10', today: '2026-12-26' })).toMatchObject({ totalAVenir: 0, totalVariables: 50 })
  })

  it('garde le mois en cours même sans dépense', () => {
    expect(housingMonths(operations, [], '2027-01-02')).toEqual(['2027-01', '2026-12', '2026-10'])
  })
})

describe('charges variables complétées par Ameublement', () => {
  const operation = (account: string, date: string, amount = -5, category = 'Courses') =>
    ({ id: account + date, account: account.split(' · ')[0] + ' · Compte', externalAccountId: account, date, amount, currency: 'EUR', category, recurrente: false }) as SpendingOperation
  const purchase = (id: string, date: string | null, prix: number | null, achete = true) => ({ id, nom: id, date, prix, achete }) as Furnishing
  // Banque A reconnectée en octobre, banque B connue depuis octobre seulement.
  const operations = [
    operation('A · 1', '2026-06-01'),
    operation('A · 1', '2026-06-22', -80, 'Logement'),
    operation('A · 1', '2026-08-20'),
    operation('A · 2', '2026-10-01'),
    operation('B · 3', '2026-10-01'),
  ]
  const purchases = missingPurchases(
    [
      purchase('avant', '2026-03-10', 500),
      purchase('même jour', '2026-06-22', 70),
      purchase('autre banque', '2026-08-08', 600),
      purchase('trou', '2026-09-10', 30),
      purchase('relevé complet', '2026-11-02', 40),
      purchase('sans date', null, 9),
      purchase('à acheter', '2026-03-10', 9, false),
    ],
    operations,
    '2026-12-26',
  )

  it('ajoute les achats des jours sans relevé complet, sans compter deux fois', () => {
    expect(purchases.map(({ id }) => id)).toEqual(['avant', 'autre banque', 'trou'])
  })

  it('totalise par trimestre, année ou depuis le début', () => {
    const total = (kind: 'trimestre' | 'annee' | 'tout', period: string) =>
      housingPeriod(operations, purchases, [], { kind, period, today: '2026-12-26' }).totalVariables
    expect([total('trimestre', '2026-T1'), total('trimestre', '2026-T2'), total('trimestre', '2026-T3')]).toEqual([500, 80, 630])
    expect([total('annee', '2026'), total('tout', 'tout')]).toEqual([1210, 1210])
  })
})

describe('travaux et décoration', () => {
  const todo = (id: string, piece: string) => ({ id, piece, texte: id }) as Todo

  it("groupe par pièce, dans l'ordre d'apparition", () => {
    const rooms = roomsOf([todo('a', 'Cuisine'), todo('b', 'Bureau'), todo('c', 'Cuisine')])
    expect(rooms.map(({ piece, todos }) => [piece, todos.map(({ id }) => id)])).toEqual([['Cuisine', ['a', 'c']], ['Bureau', ['b']]])
  })

  it('complète une adresse saisie sans protocole', () => {
    expect([toLink(' '), toLink('magasin.test/x'), toLink('http://a.test')]).toEqual([null, 'https://magasin.test/x', 'http://a.test'])
  })
})

describe("achat de l'appartement", () => {
  const event = (id: string, rubrique: SheetItem['rubrique'], date: string | null) => ({ id, rubrique, date }) as SheetItem

  it("range les événements d'une étape par date, sans date à la fin", () => {
    const items = [event('a', 'etape2', null), event('b', 'etape2', '2026-02-03'), event('c', 'etape2', '2026-01-09'), event('d', 'etape3', '2026-01-01'), event('e', 'bien', null)]
    expect(eventsOf(items, 'etape2').map(({ id }) => id)).toEqual(['c', 'b', 'a'])
  })

  it('résume la période réelle', () => {
    expect(periodLabel([event('a', 'etape2', null)])).toBeNull()
    expect(periodLabel([event('a', 'etape2', '2026-03-18'), event('b', 'etape2', '2026-03-18')])).toBe('18 mars 2026')
    expect(periodLabel([event('a', 'etape2', '2026-02-03'), event('b', 'etape2', '2025-12-09')])).toBe('9 déc. 2025 au 3 févr. 2026')
    expect(periodLabel([event('a', 'etape2', '2026-02-03'), event('b', 'etape2', '2026-02-09')])).toBe('3 au 9 févr. 2026')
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
    expect(points('2026-03-03')).toEqual([['03', 107, 0, 0], ['04', 127, 20, 2], ['05', 127, 0, 0]])
    expect(points('')[0]).toEqual(['28', 7, 0, 0])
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
