import { describe, expect, it } from 'vitest'
import { parseProduct, productScore } from '../src/integrations/openFoodFacts'
import { cookedCount, dailyNeeds, mondayOf, recentExpenses, recipePortion } from '../src/lib/nutrition'
import { FoodSchema, MealSchema, type FoodDto, type ProfileDto } from '../src/types/nutrition'

const food = (values: Partial<FoodDto>): FoodDto =>
  FoodSchema.parse({
    nom: 'Test', type: 'Autre', kcal: 100, proteines: 10, glucides: 5, lipides: 2, fibres: 1,
    micros: {}, prixKg: 10, piece: null, saison: [], conseille: null, codeBarres: null, ...values,
  })
const profile: ProfileDto = { sexe: 'homme', naissance: 1990, taille: 180, poids: 70, objectif: 'maintien' }

describe('recettes', () => {
  const foods = { a: food({ micros: { fer: 2 } }), b: food({ prixKg: null }) }

  it('calcule apports et coût pour une personne', () => {
    const { apports, cout } = recipePortion({ personnes: 2, ingredients: [{ aliment: 'a', grammes: 400 }] }, foods)
    expect(apports).toMatchObject({ kcal: 200, proteines: 20, fer: 4, calcium: 0 })
    expect(cout).toBeCloseTo(2)
  })

  it('ne donne pas de coût partiel si un prix manque', () => {
    expect(recipePortion({ personnes: 1, ingredients: [{ aliment: 'b', grammes: 100 }, { aliment: 'a', grammes: 100 }] }, foods).cout).toBeNull()
  })

  it('compte un batch une fois par semaine, un plat simple une fois par jour', () => {
    const days = ['2026-12-28', '2026-12-29', '2026-12-29', '2027-01-04']
    expect(cookedCount(days, true)).toBe(2)
    expect(cookedCount(days, false)).toBe(3)
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  })
})

describe('besoins', () => {
  it('préfère la dépense mesurée et suit l\'objectif', () => {
    const needs = dailyNeeds({ ...profile, objectif: 'seche' }, null, Array(7).fill(2500), 2026)
    expect(needs).toMatchObject({ source: 'montre', depense: 2500, besoins: { kcal: 2130, proteines: 140, magnesium: 380 } })
  })

  it('estime sinon la dépense depuis le profil', () => {
    expect(dailyNeeds(profile, null, [2500], 2026)).toMatchObject({ source: 'estimation', depense: 2558 })
  })

  it('ne devine rien sans poids ni profil', () => {
    expect(dailyNeeds({ ...profile, poids: null }, null, Array(7).fill(2500), 2026)).toBeNull()
    expect(dailyNeeds({ ...profile, taille: null }, null, [], 2026)).toBeNull()
  })

  it('ignore les dépenses de plus de quatre semaines et les jours incomplets', () => {
    const day = (date: string, value: number) => ({ date: new Date(date), value })
    expect(recentExpenses([day('2026-12-28', 2400), day('2026-12-27', 600), day('2026-12-01', 2300), day('2026-11-30', 2900)], '2026-12-29')).toEqual([2400, 2300])
  })
})

it('un repas est une recette ou un plat libre, pas les deux', () => {
  const libre = { nom: 'Restaurant', kcal: 900, proteines: null, glucides: null, lipides: null }
  const recette = '5f0c2b52-6a0c-4f0e-9d7e-0d7b0b8a1c11'
  expect(MealSchema.safeParse({ recette: null, libre, personnes: 1 }).success).toBe(true)
  expect(MealSchema.safeParse({ recette, libre, personnes: 1 }).success).toBe(false)
  expect(MealSchema.safeParse({ recette: null, libre: null, personnes: 1 }).success).toBe(false)
})

describe('produit scanné', () => {
  it('note 60 % nutrition, 30 % additifs, 10 % bio', () => {
    expect(productScore('a', [], true)).toBe(100)
    expect(productScore('c', ['modere', null], false)).toBe(52)
    expect(productScore('a', ['eleve'], true)).toBe(49)
    expect(productScore(null, [], true)).toBeNull()
  })

  it('lit une fiche, et reconnaît les variantes d\'additifs', () => {
    const product = parseProduct('3000000000000', {
      product: {
        product_name: 'Biscuit', brands: 'Marque, Autre', nutriscore_grade: 'unknown', nova_group: 4,
        additives_tags: ['en:e450i', 'en:e330', 'en:e250'], labels_tags: ['en:organic'],
        nutriments: { 'energy-kcal_100g': 450, proteins_100g: '7.5' },
      },
    })
    expect(product).toMatchObject({
      nom: 'Biscuit', marque: 'Marque', nutriscore: null, note: null, bio: true, nova: 4,
      valeurs: { kcal: 450, proteines: 7.5, sel: null },
    })
    expect(product!.additifs.map(({ risque }) => risque)).toEqual(['modere', null, 'eleve'])
  })

  it('rend null pour un produit inconnu', () => {
    expect(parseProduct('3000000000000', { status: 'failure' })).toBeNull()
  })
})
