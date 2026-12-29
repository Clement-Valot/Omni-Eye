// backend/src/services/nutrition.service.ts
//
// Aliments, recettes, repas (à venir et mangés), courses et profil, rangés par
// `keyedState` comme les listes de l'appartement (ADR 009 et 010).
import { randomUUID } from 'node:crypto'
import { fetchProduct, type ScannedProduct } from '../integrations/openFoodFacts'
import { fetchCover, type SitePreview } from '../integrations/sitePreview'
import { appError } from '../lib/errors'
import { cookedCount, dailyNeeds, mealIntake, mealKey, recipePortion, sumIntakes, type Intake, type Moment, type Needs } from '../lib/nutrition'
import { db } from '../lib/prisma'
import type { FoodDto, GroceryDto, MealDto, MenuPublicationDto, ProfileDto, RecipeDto, RecipesPublicationDto } from '../types/nutrition'
import { keyedState } from './keyedState'

export const NUTRITION_PROVIDER_PREFIX = 'nutrition_'

interface StoredRecipe extends RecipeDto {
  archivee: boolean // retirée du catalogue, gardée pour l'historique
}

interface StoredMeal extends MealDto {
  date: string
  moment: Moment
  choisi: boolean // par l'utilisateur : l'agent n'y touche plus
}

interface StoredGrocery extends GroceryDto {
  semaine: string // lundi
  aliment: string
}

const foods = keyedState<FoodDto>(`${NUTRITION_PROVIDER_PREFIX}aliments`, 'Aliments')
const recipes = keyedState<StoredRecipe>(`${NUTRITION_PROVIDER_PREFIX}recettes`, 'Recettes')
const meals = keyedState<StoredMeal>(`${NUTRITION_PROVIDER_PREFIX}repas`, 'Repas')
const groceries = keyedState<StoredGrocery>(`${NUTRITION_PROVIDER_PREFIX}courses`, 'Courses')
const profiles = keyedState<ProfileDto>(`${NUTRITION_PROVIDER_PREFIX}profil`, 'Profil nutritionnel')

const NO_PROFILE: ProfileDto = { sexe: null, naissance: null, taille: null, poids: null, objectif: 'maintien' }
const YEAR_MS = 365 * 86_400_000
const EXPENSE_DAYS = 28
const MIN_FULL_DAY_KCAL = 1200 // en dessous, la montre n'a pas été portée toute la journée

const withIds = <T extends object>(state: Record<string, T>): (T & { id: string })[] => Object.entries(state).map(([id, item]) => ({ id, ...item }))
const sameName = (a: string, b: string): boolean => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0

// Seuls le dernier poids et la dépense quotidienne sont lus dans la page Santé.
async function bodyData(userId: string, today: string): Promise<{ weight: number | null; burned: number[] }> {
  const rows = await db().entry.findMany({
    where: { userId, domain: 'HEALTH', date: { gte: new Date(Date.parse(today) - YEAR_MS), lt: new Date(today) } },
    select: { metrics: true },
    orderBy: { date: 'desc' },
  })
  const values = (key: string): number[] =>
    rows.flatMap(({ metrics }) => {
      const value = (metrics as Record<string, unknown>)[key]
      return typeof value === 'number' ? [value] : []
    })
  return { weight: values('weightKg')[0] ?? null, burned: values('caloriesBurned').filter((kcal) => kcal >= MIN_FULL_DAY_KCAL).slice(0, EXPENSE_DAYS) }
}

async function needs(userId: string, today: string): Promise<{ profil: ProfileDto; besoins: Needs | null }> {
  const [stored, { weight, burned }] = await Promise.all([profiles.read(userId), bodyData(userId, today)])
  const profil = stored.profil ?? NO_PROFILE
  return { profil, besoins: dailyNeeds(profil, weight, burned, Number(today.slice(0, 4))) }
}

const rounded = (intake: Intake): Record<string, number> =>
  Object.fromEntries(Object.entries(intake).map(([key, value]) => [key, Math.round(value * 10) / 10]))
export const summary = ({ apports, cout }: { apports: Intake; cout: number | null }): Record<string, number | null> => ({
  ...rounded(apports),
  cout: cout === null ? null : Math.round(cout * 100) / 100,
})

export const nutritionService = {
  // Un repas dont la date est passée est considéré comme mangé.
  async overview(userId: string, today: string) {
    const [foodState, recipeState, mealState, groceryState, { profil, besoins }] = await Promise.all([
      foods.read(userId),
      recipes.read(userId),
      meals.read(userId),
      groceries.read(userId),
      needs(userId, today),
    ])
    const eaten = Object.values(mealState).filter(({ date }) => date < today)
    return {
      aliments: withIds(foodState).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
      recettes: withIds(recipeState)
        .map((recipe) => {
          const days = eaten.filter(({ recette }) => recette === recipe.id).map(({ date }) => date)
          return { ...recipe, ...recipePortion(recipe, foodState), cuisinee: cookedCount(days, recipe.batch), dernierJour: days.sort().at(-1) ?? null }
        })
        .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
      repas: withIds(mealState).sort((a, b) => a.id.localeCompare(b.id)),
      courses: Object.values(groceryState),
      profil,
      besoins,
    }
  },

  async saveFood(userId: string, id: string | null, food: FoodDto): Promise<string> {
    const known = Object.entries(await foods.read(userId)).find(([key, { nom }]) => key !== id && sameName(nom, food.nom))
    if (known) throw appError(`« ${known[1].nom} » est déjà dans la base`, 409)
    const key = id ?? randomUUID()
    await foods.merge(userId, { [key]: food })
    return key
  },

  async removeFood(userId: string, id: string): Promise<void> {
    const used = Object.values(await recipes.read(userId)).filter(({ ingredients }) => ingredients.some(({ aliment }) => aliment === id))
    if (used.length > 0) throw appError(`Aliment utilisé dans « ${used[0].nom} »`, 409)
    await foods.remove(userId, id)
  },

  async saveRecipe(userId: string, id: string | null, recipe: RecipeDto): Promise<void> {
    const known = await foods.read(userId)
    if (recipe.ingredients.some(({ aliment }) => !known[aliment])) throw appError('Ingrédient inconnu', 422)
    await recipes.merge(userId, { [id ?? randomUUID()]: { ...recipe, archivee: false } })
  },

  archiveRecipe: (userId: string, id: string): Promise<boolean> => recipes.patch(userId, id, { archivee: true }),

  // null : recette sans photo, ou photo illisible.
  async recipeImage(userId: string, id: string): Promise<SitePreview | null> {
    const image = (await recipes.read(userId))[id]?.image
    return image ? fetchCover(image) : null
  },

  async saveMeal(userId: string, date: string, moment: Moment, meal: MealDto): Promise<void> {
    if (meal.recette && !(await recipes.read(userId))[meal.recette]) throw appError('Recette introuvable', 404)
    await meals.merge(userId, { [mealKey(date, moment)]: { ...meal, date, moment, choisi: true } })
  },

  removeMeal: (userId: string, date: string, moment: Moment): Promise<void> => meals.remove(userId, mealKey(date, moment)),

  saveGrocery: (userId: string, semaine: string, aliment: string, item: GroceryDto): Promise<void> =>
    groceries.merge(userId, { [`${semaine}_${aliment}`]: { ...item, semaine, aliment } }),

  saveProfile: (userId: string, profile: ProfileDto): Promise<void> => profiles.merge(userId, { profil: profile }),

  product: (code: string): Promise<ScannedProduct | null> => fetchProduct(code),

  // ── Publications de l'agent ──────────────────────────────────────────────

  // Un aliment du même nom est remplacé ; ce que l'agent ne voit pas (code
  // barres, vitamines et minéraux omis) est gardé.
  async publishFoods(userId: string, published: FoodDto[]): Promise<void> {
    const known = Object.entries(await foods.read(userId))
    await foods.merge(
      userId,
      Object.fromEntries(
        published.map((food) => {
          const [id, previous] = known.find(([, { nom }]) => sameName(nom, food.nom)) ?? [randomUUID(), undefined]
          return [id, { ...food, micros: { ...previous?.micros, ...food.micros }, codeBarres: food.codeBarres ?? previous?.codeBarres ?? null }]
        }),
      ),
    )
  },

  async publishRecipes(userId: string, { recettes }: RecipesPublicationDto) {
    const [foodState, recipeState] = await Promise.all([foods.read(userId), recipes.read(userId)])
    const foodEntries = Object.entries(foodState)
    const unknown = new Set<string>()
    const saved = Object.fromEntries(
      recettes.map((recipe) => {
        const id = Object.entries(recipeState).find(([, { nom }]) => sameName(nom, recipe.nom))?.[0] ?? randomUUID()
        const ingredients = recipe.ingredients.flatMap(({ aliment, grammes }) => {
          const food = foodEntries.find(([, { nom }]) => sameName(nom, aliment))
          if (!food) unknown.add(aliment)
          return food ? [{ aliment: food[0], grammes }] : []
        })
        return [id, { ...recipe, ingredients, archivee: false }]
      }),
    )
    if (unknown.size > 0) throw appError(`Aliments absents de la base, à publier d'abord : ${[...unknown].join(', ')}`, 422)
    await recipes.merge(userId, saved)
    return Object.values(saved).map((recipe) => ({ nom: recipe.nom, parPersonne: summary(recipePortion(recipe, foodState)) }))
  },

  // N'écrit que les jours à venir, et laisse les repas choisis par l'utilisateur.
  async publishMenu(userId: string, { repas }: MenuPublicationDto, today: string) {
    const [foodState, recipeState, mealState, { besoins }] = await Promise.all([foods.read(userId), recipes.read(userId), meals.read(userId), needs(userId, today)])
    const catalogue = Object.entries(recipeState).filter(([, { archivee }]) => !archivee)
    const past = repas.filter(({ date }) => date < today)
    if (past.length > 0) throw appError(`Jour déjà passé : ${past[0].date}`, 422)
    const unknown = repas.filter(({ recette }) => !catalogue.some(([, { nom }]) => sameName(nom, recette)))
    if (unknown.length > 0) throw appError(`Recettes absentes du catalogue, à publier d'abord : ${unknown.map(({ recette }) => recette).join(', ')}`, 422)

    const kept = repas.filter(({ date, moment }) => mealState[mealKey(date, moment)]?.choisi)
    const added = Object.fromEntries(
      repas
        .filter((meal) => !kept.includes(meal))
        .map(({ date, moment, recette, personnes }) => [
          mealKey(date, moment),
          { date, moment, personnes, recette: catalogue.find(([, { nom }]) => sameName(nom, recette))![0], libre: null, choisi: false },
        ]),
    )
    if (Object.keys(added).length > 0) await meals.merge(userId, added)

    const portions: Record<string, { apports: Intake }> = Object.fromEntries(Object.entries(recipeState).map(([id, recipe]) => [id, recipePortion(recipe, foodState)]))
    const planned = Object.values({ ...mealState, ...added })
    return {
      publie: Object.keys(added).length,
      gardes: kept.map(({ date, moment }) => `${date} ${moment}`),
      besoinsParJour: besoins?.besoins ?? null,
      apportsParJour: [...new Set(repas.map(({ date }) => date))].sort().map((date) => ({
        date,
        ...rounded(sumIntakes(planned.filter((meal) => meal.date === date).map((meal) => mealIntake(meal, portions)))),
      })),
    }
  },
}
