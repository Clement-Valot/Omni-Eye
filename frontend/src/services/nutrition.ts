// frontend/src/services/nutrition.ts
import { api } from './api'
import type { FoodInput, GroceryInput, MealInput, Moment, Nutrition, NutritionProfile, RecipeInput, ScannedProduct } from '@/types/nutrition'

const BASE = '/api/nutrition'

export const nutritionApi = {
  get: async (): Promise<Nutrition> => (await api.get<{ data: Nutrition }>(BASE)).data.data,

  // Sans `id` : nouvel aliment. Rend son identifiant.
  saveFood: async (id: string | undefined, food: FoodInput): Promise<string> => {
    if (!id) return (await api.post<{ data: { id: string } }>(`${BASE}/aliments`, food)).data.data.id
    await api.put(`${BASE}/aliments/${id}`, food)
    return id
  },
  removeFood: async (id: string): Promise<void> => void (await api.delete(`${BASE}/aliments/${id}`)),

  saveRecipe: async (id: string | undefined, recipe: RecipeInput): Promise<void> => {
    if (id) await api.put(`${BASE}/recettes/${id}`, recipe)
    else await api.post(`${BASE}/recettes`, recipe)
  },
  archiveRecipe: async (id: string): Promise<void> => void (await api.delete(`${BASE}/recettes/${id}`)),

  // null : recette sans photo lisible.
  recipeImage: async (id: string): Promise<Blob | null> => {
    const { data, status } = await api.get<Blob>(`${BASE}/recettes/${id}/image`, { responseType: 'blob' })
    return status === 204 ? null : data
  },

  saveMeal: async (date: string, moment: Moment, meal: MealInput): Promise<void> => void (await api.put(`${BASE}/repas/${date}/${moment}`, meal)),
  removeMeal: async (date: string, moment: Moment): Promise<void> => void (await api.delete(`${BASE}/repas/${date}/${moment}`)),

  saveGrocery: async (semaine: string, aliment: string, item: GroceryInput): Promise<void> =>
    void (await api.put(`${BASE}/courses/${semaine}/${aliment}`, item)),

  saveProfile: async (profile: NutritionProfile): Promise<void> => void (await api.put(`${BASE}/profil`, profile)),

  product: async (code: string): Promise<ScannedProduct> => (await api.get<{ data: ScannedProduct }>(`${BASE}/produits/${code}`)).data.data,
}
