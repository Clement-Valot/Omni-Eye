// frontend/src/components/domain/nutrition/RecipeImage.tsx
import { useEffect, useState } from 'react'
import { useRecipeImage } from '@/hooks/useNutrition'
import type { Food, Recipe } from '@/types/nutrition'
import { DishDrawing } from './DishDrawing'

// La photo de la recette, sinon un dessin de ses ingrédients.
export function RecipeImage({ recipe, foods, className }: { recipe: Pick<Recipe, 'id' | 'image' | 'nom' | 'ingredients'>; foods: Food[]; className: string }) {
  const { data } = useRecipeImage(recipe.id, recipe.image)
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    const objectUrl = URL.createObjectURL(data)
    setSrc(objectUrl)
    return () => {
      URL.revokeObjectURL(objectUrl)
      setSrc(null)
    }
  }, [data])

  return (
    <div className={`flex items-center justify-center overflow-hidden bg-accent/30 ${className}`}>
      {src ? (
        <img src={src} alt="" onError={() => setSrc(null)} className="h-full w-full object-cover" />
      ) : (
        <DishDrawing recipe={recipe} foods={foods} />
      )}
    </div>
  )
}
