// frontend/src/utils/nutrition.ts
import type { Food, FoodType, Grocery, Intake, MacroKey, Meal, MicroKey, Moment, Nutrition, Recipe, ScannedProduct } from '@/types/nutrition'
import { addDays, formatDay } from './date'
import { formatNumber } from './format'

export const MACROS: { key: MacroKey; label: string; short: string; unit: string }[] = [
  { key: 'kcal', label: 'Calories', short: 'kcal', unit: 'kcal' },
  { key: 'proteines', label: 'Protéines', short: 'Prot.', unit: 'g' },
  { key: 'glucides', label: 'Glucides', short: 'Gluc.', unit: 'g' },
  { key: 'lipides', label: 'Lipides', short: 'Lip.', unit: 'g' },
  { key: 'fibres', label: 'Fibres', short: 'Fibres', unit: 'g' },
]
export const MICROS: { key: MicroKey; label: string; unit: string }[] = [
  { key: 'vitamineA', label: 'Vitamine A', unit: 'µg' },
  { key: 'vitamineB9', label: 'Vitamine B9', unit: 'µg' },
  { key: 'vitamineB12', label: 'Vitamine B12', unit: 'µg' },
  { key: 'vitamineC', label: 'Vitamine C', unit: 'mg' },
  { key: 'vitamineD', label: 'Vitamine D', unit: 'µg' },
  { key: 'vitamineE', label: 'Vitamine E', unit: 'mg' },
  { key: 'vitamineK', label: 'Vitamine K', unit: 'µg' },
  { key: 'calcium', label: 'Calcium', unit: 'mg' },
  { key: 'fer', label: 'Fer', unit: 'mg' },
  { key: 'magnesium', label: 'Magnésium', unit: 'mg' },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
  { key: 'zinc', label: 'Zinc', unit: 'mg' },
  { key: 'omega3', label: 'Oméga-3', unit: 'g' },
]
export const MOMENTS: { key: Moment; label: string }[] = [
  { key: 'petit-dejeuner', label: 'Petit-déjeuner' },
  { key: 'midi', label: 'Midi' },
  { key: 'collation', label: 'Collation' },
  { key: 'soir', label: 'Soir' },
]
export const momentLabel = (moment: Moment): string => MOMENTS.find(({ key }) => key === moment)!.label

// Ordre habituel d'un passage en magasin.
const AISLES: { name: string; types: FoodType[] }[] = [
  { name: 'Fruits et légumes', types: ['Légume', 'Fruit'] },
  { name: 'Boucherie et poissonnerie', types: ['Viande', 'Poisson'] },
  { name: 'Crèmerie et œufs', types: ['Produit laitier', 'Œuf'] },
  { name: 'Épicerie', types: ['Céréale', 'Légumineuse', 'Fruit à coque', 'Matière grasse', 'Condiment', 'Snack'] },
  { name: 'Boissons', types: ['Boisson'] },
  { name: 'Autres', types: ['Autre'] },
]

export const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/gi, 'oe').toLowerCase().trim()

export function mondayOf(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
}
export const weekDays = (monday: string): string[] => Array.from({ length: 7 }, (_, index) => addDays(monday, index))

export function weekLabel(monday: string, today: string): string {
  const offset = Math.round((Date.parse(monday) - Date.parse(mondayOf(today))) / (7 * 86_400_000))
  if (offset === 0) return 'Cette semaine'
  if (offset === 1) return 'Semaine prochaine'
  return `Semaine du ${formatDay(monday, { day: 'numeric', month: 'long' })}`
}

export const isInSeason = (food: Food, month: number): boolean => food.saison.length === 0 || food.saison.includes(month)

export function mealName(meal: Meal, recipes: Map<string, Recipe>): string {
  return meal.libre?.nom ?? recipes.get(meal.recette ?? '')?.nom ?? 'Recette supprimée'
}

// Recettes des midis de semaine, à préparer la veille du lundi au soir.
export function batchRecipes({ recettes, repas }: Pick<Nutrition, 'recettes' | 'repas'>, monday: string): string[] {
  const batches = new Map(recettes.filter(({ batch }) => batch).map(({ id, nom }) => [id, nom]))
  const names = repas
    .filter(({ date, moment }) => moment === 'midi' && date >= monday && date < addDays(monday, 5))
    .flatMap(({ recette }) => batches.get(recette ?? '') ?? [])
  return [...new Set(names)]
}

// null : plat libre sans estimation.
export function mealIntake(meal: Meal, recipes: Map<string, Recipe>): Partial<Intake> | null {
  if (meal.recette) return recipes.get(meal.recette)?.apports ?? null
  if (!meal.libre || meal.libre.kcal === null) return null
  const { kcal, proteines, glucides, lipides } = meal.libre
  return { kcal, proteines: proteines ?? 0, glucides: glucides ?? 0, lipides: lipides ?? 0 }
}

// Moyenne par jour, sur les jours qui ont au moins un repas estimé.
export function averageIntake(meals: Meal[], recipes: Map<string, Recipe>): { apports: Intake; jours: number; sansEstimation: number } {
  const apports = Object.fromEntries([...MACROS, ...MICROS].map(({ key }) => [key, 0])) as Intake
  const days = new Set<string>()
  let sansEstimation = 0
  for (const meal of meals) {
    const intake = mealIntake(meal, recipes)
    if (!intake) {
      sansEstimation += 1
      continue
    }
    days.add(meal.date)
    for (const [key, value] of Object.entries(intake)) apports[key as keyof Intake] += value
  }
  if (days.size > 0) for (const { key } of [...MACROS, ...MICROS]) apports[key] /= days.size
  return { apports, jours: days.size, sansEstimation }
}

// Part de chaque macro dans les calories, en pourcentage entier. Les glucides
// prennent le reste de l'arrondi : le total fait toujours 100 (ou 0 sans calorie).
export function macroShares({ proteines, lipides, glucides }: Pick<Intake, 'proteines' | 'lipides' | 'glucides'>): Record<'proteines' | 'lipides' | 'glucides', number> {
  const [protein, fat, carbs] = [proteines * 4, lipides * 9, Math.max(0, glucides) * 4]
  const total = protein + fat + carbs
  if (total <= 0) return { proteines: 0, lipides: 0, glucides: 0 }
  const proteinShare = Math.round((protein / total) * 100)
  const fatShare = Math.min(100 - proteinShare, Math.round((fat / total) * 100))
  return { proteines: proteinShare, lipides: fatShare, glucides: 100 - proteinShare - fatShare }
}

// ── Courses ────────────────────────────────────────────────────────────────

export interface GroceryLine {
  food: Food
  grammes: number // menu restant et ajouts ; 0 : ajouté sans quantité
  pris: boolean
  item: Grocery | null
}

export function groceryLines(data: Nutrition, monday: string, today: string): GroceryLine[] {
  const recipes = new Map(data.recettes.map((recipe) => [recipe.id, recipe]))
  const needed = new Map<string, number>()
  const last = addDays(monday, 6)
  for (const { date, recette, personnes } of data.repas) {
    const recipe = recette && date >= monday && date <= last && date >= today ? recipes.get(recette) : undefined
    for (const { aliment, grammes } of recipe?.ingredients ?? []) {
      needed.set(aliment, (needed.get(aliment) ?? 0) + (grammes * personnes) / recipe!.personnes)
    }
  }
  const items = new Map(data.courses.filter(({ semaine }) => semaine === monday).map((item) => [item.aliment, item]))
  return data.aliments.flatMap((food) => {
    const item = items.get(food.id) ?? null
    const grammes = (needed.get(food.id) ?? 0) + (item?.manuel ? item.ajoute : 0)
    if (!needed.has(food.id) && !item?.manuel && item?.coche == null) return []
    // Menu changé après la coche : à reprendre si la quantité ne suffit plus.
    const pris = item?.coche != null && item.coche >= grammes - 0.5
    return [{ food, grammes: pris ? Math.max(grammes, item.coche!) : grammes, pris, item }]
  })
}

export const linePrice = ({ food, grammes }: GroceryLine): number | null => (food.prixKg === null ? null : (food.prixKg * grammes) / 1000)

export function byAisle(lines: GroceryLine[]): { name: string; lines: GroceryLine[] }[] {
  return AISLES.map(({ name, types }) => ({ name, lines: lines.filter(({ food }) => types.includes(food.type)) })).filter((aisle) => aisle.lines.length > 0)
}

export function formatQuantity(grammes: number, food: Pick<Food, 'piece' | 'type'>): string {
  if (grammes === 0) return ''
  if (food.piece) {
    const pieces = Math.max(0.5, Math.round((grammes / food.piece) * 2) / 2)
    return `${formatNumber(pieces)} ${pieces >= 2 ? 'pièces' : 'pièce'}`
  }
  const units = food.type === 'Boisson' ? ['ml', 'l'] : ['g', 'kg']
  if (grammes >= 1000) return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(grammes / 1000)} ${units[1]}`
  return `${grammes < 10 ? formatNumber(grammes) : Math.round(grammes)} ${units[0]}`
}

// On achète des pièces entières.
export function formatPurchase(line: GroceryLine): string {
  const { food, grammes } = line
  return food.piece && grammes > 0 ? formatQuantity(Math.ceil(grammes / food.piece - 0.05) * food.piece || food.piece, food) : formatQuantity(grammes, food)
}

// ── Produits scannés ───────────────────────────────────────────────────────

export function scoreLabel(note: number): { label: string; color: string } {
  if (note >= 75) return { label: 'Excellent', color: '#15803d' }
  if (note >= 50) return { label: 'Bon', color: '#4d7c0f' }
  if (note >= 25) return { label: 'Médiocre', color: '#c2410c' }
  return { label: 'Mauvais', color: '#b91c1c' }
}

export const productName = ({ nom, marque }: ScannedProduct): string => (marque && !plain(nom).includes(plain(marque)) ? `${nom} (${marque})` : nom).slice(0, 80)
