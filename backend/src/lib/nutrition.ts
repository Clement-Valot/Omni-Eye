// backend/src/lib/nutrition.ts
//
// Calculs de la page Nutrition : apports et coût d'une recette, besoins du
// corps. Faits ici et jamais par l'agent, comme les montants de Finance.
import type { FoodDto, MealDto, ProfileDto, RecipeDto } from '../types/nutrition'

export const FOOD_TYPES = [
  'Légume', 'Fruit', 'Viande', 'Poisson', 'Œuf', 'Produit laitier', 'Céréale', 'Légumineuse',
  'Fruit à coque', 'Matière grasse', 'Condiment', 'Snack', 'Boisson', 'Autre',
] as const
export const MACROS = ['kcal', 'proteines', 'glucides', 'lipides', 'fibres'] as const
export const MICROS = [
  'vitamineA', 'vitamineB9', 'vitamineB12', 'vitamineC', 'vitamineD', 'vitamineE', 'vitamineK',
  'calcium', 'fer', 'magnesium', 'potassium', 'zinc', 'omega3',
] as const
export const MOMENTS = ['petit-dejeuner', 'midi', 'collation', 'soir'] as const

export type Moment = (typeof MOMENTS)[number]
export type Nutrient = (typeof MACROS)[number] | (typeof MICROS)[number]
export type Intake = Record<Nutrient, number>

const NUTRIENTS: Nutrient[] = [...MACROS, ...MICROS]
const DAY_MS = 86_400_000

const emptyIntake = (): Intake => Object.fromEntries(NUTRIENTS.map((key) => [key, 0])) as Intake
const isMacro = (key: Nutrient): key is (typeof MACROS)[number] => (MACROS as readonly string[]).includes(key)

export function addIntake(total: Intake, added: Partial<Intake>): Intake {
  return Object.fromEntries(NUTRIENTS.map((key) => [key, total[key] + (added[key] ?? 0)])) as Intake
}

export const sumIntakes = (intakes: Partial<Intake>[]): Intake => intakes.reduce(addIntake, emptyIntake()) as Intake

// Pour une personne. `cout` est null si le prix d'un ingrédient manque.
export function recipePortion(recipe: Pick<RecipeDto, 'ingredients' | 'personnes'>, foods: Record<string, FoodDto>): { apports: Intake; cout: number | null } {
  const apports = emptyIntake()
  let cout: number | null = 0
  for (const { aliment, grammes } of recipe.ingredients) {
    const food = foods[aliment]
    const portion = grammes / recipe.personnes
    if (!food || food.prixKg === null) cout = null
    else if (cout !== null) cout += (portion / 1000) * food.prixKg
    if (!food) continue
    for (const key of NUTRIENTS) apports[key] += (portion / 100) * (isMacro(key) ? food[key] : (food.micros[key] ?? 0))
  }
  return { apports, cout }
}

// Lundi de la semaine d'un jour « 2026-12-29 ».
export function mondayOf(day: string): string {
  const time = Date.parse(day)
  return new Date(time - ((new Date(time).getUTCDay() + 6) % 7) * DAY_MS).toISOString().slice(0, 10)
}

// Une recette de batch cooking est cuisinée une fois pour toute la semaine,
// les autres une fois par jour où elles sont mangées.
export function cookedCount(days: string[], batch: boolean): number {
  return new Set(batch ? days.map(mondayOf) : days).size
}

export const mealKey = (date: string, moment: Moment): string => `${date}_${moment}`

export interface Needs {
  besoins: Intake
  poids: number
  depense: number
  source: 'montre' | 'estimation' // dépense mesurée, ou calculée depuis le profil
}

const ENERGY = { seche: 0.85, maintien: 1, masse: 1.1 }
const PROTEIN_PER_KG = { seche: 2, maintien: 1.6, masse: 1.8 }
const LIPIDS_SHARE = 0.3
const MODERATE_ACTIVITY = 1.55
const MIN_FULL_DAY_KCAL = 1200 // en dessous, la montre n'a pas été portée toute la journée

// Dépense au repos, Mifflin-St Jeor.
function restingExpense(profile: ProfileDto, weight: number, year: number): number | null {
  const { sexe, naissance, taille } = profile
  if (!sexe || !naissance || !taille) return null
  return 10 * weight + 6.25 * taille - 5 * (year - naissance) + (sexe === 'homme' ? 5 : -161)
}

// Vitamines et minéraux : références de l'Anses (2021) pour un adulte. Sans
// sexe renseigné, la plus haute des deux. Zinc : niveau moyen de phytates.
function references(sexe: ProfileDto['sexe']): Omit<Intake, 'kcal' | 'proteines' | 'glucides' | 'lipides'> {
  const pick = (homme: number, femme: number): number => (sexe === 'homme' ? homme : sexe === 'femme' ? femme : Math.max(homme, femme))
  return {
    fibres: 30,
    vitamineA: pick(750, 650),
    vitamineB9: 330,
    vitamineB12: 4,
    vitamineC: 110,
    vitamineD: 15,
    vitamineE: pick(10, 9),
    vitamineK: 79,
    calcium: 950,
    fer: pick(11, 16),
    magnesium: pick(380, 300),
    potassium: 3500,
    zinc: pick(11.7, 9.3),
    omega3: 2.5,
  }
}

// Quatre dernières semaines : une vieille synchronisation ne dit rien d'aujourd'hui.
export function recentExpenses(days: { date: Date; value: number }[], today: string): number[] {
  const from = Date.parse(today) - 28 * DAY_MS
  return days.filter(({ date, value }) => date.getTime() >= from && value >= MIN_FULL_DAY_KCAL).map(({ value }) => value)
}

// Besoins d'une journée. null : ni poids, ni de quoi estimer la dépense.
export function dailyNeeds(profile: ProfileDto, lastWeight: number | null, burned: number[], year: number): Needs | null {
  const weight = profile.poids ?? lastWeight
  if (weight === null) return null
  const measured = burned.length >= 7 ? burned.reduce((sum, value) => sum + value, 0) / burned.length : null
  const resting = restingExpense(profile, weight, year)
  const expense = measured ?? (resting && resting * MODERATE_ACTIVITY)
  if (!expense) return null
  const kcal = Math.round((expense * ENERGY[profile.objectif]) / 10) * 10
  const proteines = Math.round(weight * PROTEIN_PER_KG[profile.objectif])
  const lipides = Math.round((kcal * LIPIDS_SHARE) / 9)
  return {
    besoins: { kcal, proteines, lipides, glucides: Math.round((kcal - proteines * 4 - lipides * 9) / 4), ...references(profile.sexe) },
    poids: weight,
    depense: Math.round(expense),
    source: measured === null ? 'estimation' : 'montre',
  }
}

// Apports d'un repas pour une personne.
export function mealIntake(meal: Pick<MealDto, 'recette' | 'libre'>, portions: Record<string, { apports: Intake }>): Partial<Intake> {
  if (meal.recette) return portions[meal.recette]?.apports ?? {}
  const { kcal, proteines, glucides, lipides } = meal.libre!
  return { kcal: kcal ?? 0, proteines: proteines ?? 0, glucides: glucides ?? 0, lipides: lipides ?? 0 }
}
