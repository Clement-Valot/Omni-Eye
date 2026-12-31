// frontend/src/hooks/useNutrition.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { nutritionApi } from '@/services/nutrition'
import type { FoodInput, GroceryInput, MealInput, Moment, Nutrition, RecipeInput } from '@/types/nutrition'

const nutritionKey = ['nutrition'] as const

// Recettes et menu sont publiés depuis Claude : relus à chaque retour sur la page.
export function useNutrition(live = true) {
  return useQuery({ queryKey: nutritionKey, queryFn: nutritionApi.get, refetchOnWindowFocus: live, ...(live && { staleTime: 0 }) })
}

function useNutritionMutation<T, R>(mutationFn: (input: T) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSettled: () => client.invalidateQueries({ queryKey: nutritionKey }) })
}

export const useSaveFood = () => useNutritionMutation(({ id, food }: { id?: string; food: FoodInput }) => nutritionApi.saveFood(id, food))
export const useRemoveFood = () => useNutritionMutation(nutritionApi.removeFood)
export const useSaveRecipe = () => useNutritionMutation(({ id, recipe }: { id?: string; recipe: RecipeInput }) => nutritionApi.saveRecipe(id, recipe))
export const useArchiveRecipe = () => useNutritionMutation(nutritionApi.archiveRecipe)
export const useSaveMeal = () =>
  useNutritionMutation(({ date, moment, meal }: { date: string; moment: Moment; meal: MealInput }) => nutritionApi.saveMeal(date, moment, meal))
export const useRemoveMeal = () => useNutritionMutation(({ date, moment }: { date: string; moment: Moment }) => nutritionApi.removeMeal(date, moment))
export const useSaveProfile = () => useNutritionMutation(nutritionApi.saveProfile)

interface SaveGrocery {
  semaine: string
  aliment: string
  item: GroceryInput
}

// Affichée sans attendre la réponse : en magasin, le réseau est lent.
export function useSaveGrocery() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: ['nutrition-grocery'],
    mutationFn: ({ semaine, aliment, item }: SaveGrocery) => nutritionApi.saveGrocery(semaine, aliment, item),
    onMutate: async ({ semaine, aliment, item }) => {
      await client.cancelQueries({ queryKey: nutritionKey })
      client.setQueryData<Nutrition>(
        nutritionKey,
        (data) =>
          data && {
            ...data,
            courses: [...data.courses.filter((other) => other.semaine !== semaine || other.aliment !== aliment), { ...item, semaine, aliment }],
          },
      )
    },
    // Plusieurs cases cochées à la suite : une seule relecture, après la dernière.
    onSettled: () => {
      if (client.isMutating({ mutationKey: ['nutrition-grocery'] }) === 1) return client.invalidateQueries({ queryKey: nutritionKey })
    },
  })
}

// Hors de la clé « nutrition » : cocher un article ne recharge pas les photos.
export function useRecipeImage(id: string, url: string | null) {
  return useQuery({
    queryKey: ['recipe-image', id, url],
    queryFn: () => nutritionApi.recipeImage(id),
    enabled: url !== null,
    staleTime: Infinity,
    retry: false,
  })
}

export const useScannedProduct = (code: string | null) =>
  useQuery({ queryKey: ['product', code], queryFn: () => nutritionApi.product(code!), enabled: code !== null, staleTime: Infinity, retry: false })
