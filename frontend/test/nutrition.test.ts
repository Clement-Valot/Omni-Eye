import { describe, expect, it } from 'vitest'
import type { Food, Grocery, Meal, Nutrition, Recipe } from '@/types/nutrition'
import { dishOf } from '@/utils/dish'
import { averageIntake, byAisle, formatPurchase, formatQuantity, groceryLines, linePrice, macroShares, mondayOf, plain, weekLabel } from '@/utils/nutrition'

const food = (values: Partial<Food>): Food => ({
  id: 'riz', nom: 'Riz', type: 'Céréale', kcal: 350, proteines: 7, glucides: 78, lipides: 1, fibres: 1,
  micros: {}, prixKg: 2, piece: null, saison: [], conseille: null, codeBarres: null, ...values,
})
const recipe = { id: 'r', nom: 'Riz au kiwi', personnes: 2, ingredients: [{ aliment: 'riz', grammes: 200 }, { aliment: 'kiwi', grammes: 200 }], apports: { kcal: 400, proteines: 10 } } as unknown as Recipe
const meal = (date: string, values: Partial<Meal> = {}): Meal => ({ id: `${date}_midi`, date, moment: 'midi', recette: 'r', libre: null, personnes: 1, choisi: false, ...values })
const nutrition = (repas: Meal[], courses: Grocery[] = []): Nutrition => ({
  aliments: [food({}), food({ id: 'kiwi', nom: 'Kiwi', type: 'Fruit', piece: 90, prixKg: null }), food({ id: 'eau', nom: 'Eau', type: 'Boisson' })],
  recettes: [recipe], repas, courses, profil: { sexe: null, naissance: null, taille: null, poids: null, objectif: 'maintien' }, besoins: null,
})
const MONDAY = '2027-01-04'

describe('courses', () => {
  const repas = [meal('2027-01-04'), meal('2027-01-05', { personnes: 3 }), meal('2027-01-12')]

  it('additionne le menu à venir de la semaine, par rayon', () => {
    const lines = groceryLines(nutrition(repas), MONDAY, '2027-01-02')
    expect(lines.map(({ food: { id }, grammes }) => [id, grammes])).toEqual([['riz', 400], ['kiwi', 400]])
    expect(linePrice(lines[0])).toBeCloseTo(0.8)
    expect(linePrice(lines[1])).toBeNull()
    expect(formatPurchase(lines[1])).toBe('5 pièces')
    expect(byAisle(lines).map(({ name }) => name)).toEqual(['Fruits et légumes', 'Épicerie'])
    expect(groceryLines(nutrition(repas), MONDAY, '2027-01-05')[0].grammes).toBe(300)
  })

  it('garde un article coché, et le redemande si le menu en veut plus', () => {
    const item = { semaine: MONDAY, aliment: 'riz', manuel: false, ajoute: 0, coche: 400 }
    const riz = (today: string, coche: number) => groceryLines(nutrition(repas, [{ ...item, coche }]), MONDAY, today)[0]
    expect(riz('2027-01-02', 400).pris).toBe(true)
    expect(riz('2027-01-09', 400).pris).toBe(true)
    expect(riz('2027-01-02', 100).pris).toBe(false)
  })

  it('ajoute à la main, avec ou sans quantité', () => {
    const item = { semaine: MONDAY, aliment: 'eau', manuel: true, ajoute: 0, coche: null }
    expect(groceryLines(nutrition([], [item]), MONDAY, MONDAY)).toMatchObject([{ grammes: 0, pris: false }])
    expect(groceryLines(nutrition([], [{ ...item, coche: 0 }]), MONDAY, MONDAY)).toMatchObject([{ pris: true }])
    expect(formatQuantity(1500, { piece: null, type: 'Boisson' })).toBe('1,5 l')
  })
})

it('moyenne par jour, sans compter un plat non estimé', () => {
  const libre = (kcal: number | null) => ({ recette: null, libre: { nom: 'Resto', kcal, proteines: null, glucides: null, lipides: null } })
  const result = averageIntake([meal('2027-01-04'), meal('2027-01-04', libre(800)), meal('2027-01-05'), meal('2027-01-06', libre(null))], new Map([['r', recipe]]))
  expect(result).toMatchObject({ jours: 2, sansEstimation: 1, apports: { kcal: 800, proteines: 10 } })
})

describe('part des macros dans les calories', () => {
  it('suit 4, 9 et 4 kcal par gramme', () => {
    expect(macroShares({ proteines: 100, lipides: 100, glucides: 175 })).toEqual({ proteines: 20, lipides: 45, glucides: 35 })
  })

  it("donne le reste de l'arrondi aux glucides, sans jamais dépasser 100", () => {
    // 33,3 % chacun
    expect(macroShares({ proteines: 9, lipides: 4, glucides: 9 })).toEqual({ proteines: 33, lipides: 33, glucides: 34 })
    // 12,5 % et 87,5 % : les deux arrondis donneraient 101
    expect(macroShares({ proteines: 9, lipides: 28, glucides: 0 })).toEqual({ proteines: 13, lipides: 87, glucides: 0 })
  })

  it('ne divise pas par zéro', () => {
    expect(macroShares({ proteines: 0, lipides: 0, glucides: 0 })).toEqual({ proteines: 0, lipides: 0, glucides: 0 })
  })
})

it('semaines et recherche', () => {
  expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  expect(weekLabel('2027-01-04', '2026-12-29')).toBe('Semaine prochaine')
  expect(plain(' Bœuf séché ')).toBe('boeuf seche')
})

it('dessine un plat stable, dans son assiette', () => {
  const foods = new Map([['riz', food({})], ['kiwi', food({ id: 'kiwi', nom: 'Kiwi', type: 'Fruit' })]])
  const dish = dishOf(recipe, foods)
  expect(dish).toEqual(dishOf(recipe, foods))
  expect(new Set(dish.pieces.map(({ shape }) => shape))).toEqual(new Set(['grain', 'disc']))
  expect(dish.pieces.every(({ x, y }) => Math.hypot(x, y) < 96)).toBe(true)
  expect(dishOf({ nom: 'Vide', ingredients: [] }, foods).pieces).toEqual([])
})
