// frontend/src/components/domain/nutrition/RecipeForm.tsx
import { useState, type FormEvent } from 'react'
import { RemoveIcon } from '@/components/ui/icons'
import { useSaveRecipe } from '@/hooks/useNutrition'
import type { Food, Recipe } from '@/types/nutrition'
import { FoodForm } from './FoodForm'
import { FoodPicker } from './FoodPicker'

interface RecipeFormProps {
  recipe?: Recipe // absente : nouvelle recette
  foods: Food[]
  onClose: () => void
}

export function RecipeForm({ recipe, foods, onClose }: RecipeFormProps) {
  const save = useSaveRecipe()
  const [nom, setNom] = useState(recipe?.nom ?? '')
  const [description, setDescription] = useState(recipe?.description ?? '')
  const [image, setImage] = useState(recipe?.image ?? '')
  const [tempsMin, setTempsMin] = useState(String(recipe?.tempsMin ?? 30))
  const [personnes, setPersonnes] = useState(String(recipe?.personnes ?? 2))
  const [batch, setBatch] = useState(recipe?.batch ?? false)
  const [etapes, setEtapes] = useState(recipe?.etapes.join('\n') ?? '')
  const [ingredients, setIngredients] = useState(() => (recipe?.ingredients ?? []).map(({ aliment, grammes }) => ({ aliment, grammes: String(grammes) })))
  const [creating, setCreating] = useState<string | null>(null)
  const names = new Map(foods.map((food) => [food.id, food]))
  const add = (aliment: string, grammes: number | null): void => {
    if (!ingredients.some((other) => other.aliment === aliment)) setIngredients([...ingredients, { aliment, grammes: String(grammes ?? '') }])
  }

  if (creating !== null) {
    return (
      <FoodForm
        initial={{ nom: creating }}
        onClose={() => setCreating(null)}
        onSaved={(id) => {
          add(id, null)
          setCreating(null)
        }}
      />
    )
  }

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      {
        id: recipe?.id,
        recipe: {
          nom: nom.trim(),
          description: description.trim(),
          image: image.trim() || null,
          tempsMin: Number(tempsMin),
          personnes: Number(personnes),
          batch,
          etapes: etapes.split('\n').map((line) => line.trim()).filter(Boolean),
          ingredients: ingredients.map(({ aliment, grammes }) => ({ aliment, grammes: Number(grammes) })),
        },
      },
      { onSuccess: onClose },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3 text-xs text-gray-600">
      <label className="col-span-2">
        Recette
        <input required autoFocus={!recipe} maxLength={120} pattern=".*\S.*" value={nom} onChange={(event) => setNom(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="col-span-2">
        Description
        <textarea required rows={2} maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label>
        Temps (min)
        <input required type="number" min={1} max={600} value={tempsMin} onChange={(event) => setTempsMin(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label>
        Pour combien de personnes
        <input required type="number" min={1} max={20} value={personnes} onChange={(event) => setPersonnes(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="col-span-2 flex min-h-10 items-center gap-3 text-sm text-gray-800">
        <input type="checkbox" checked={batch} onChange={(event) => setBatch(event.target.checked)} className="h-5 w-5 accent-brand-600" />
        Batch cooking, à préparer le dimanche soir
      </label>
      <div className="col-span-2 space-y-2">
        <p className="font-medium text-gray-700">Ingrédients, en grammes pour toute la recette</p>
        <ul className="space-y-1">
          {ingredients.map(({ aliment, grammes }, index) => {
            const name = names.get(aliment)?.nom ?? 'Nouvel aliment'
            return (
              <li key={aliment} className="flex items-center gap-2 text-sm text-gray-800">
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <input
                  required
                  type="number"
                  min={0.1}
                  max={20000}
                  step="any"
                  aria-label={`Grammes de ${name}`}
                  value={grammes}
                  onChange={(event) => setIngredients(ingredients.map((other, position) => (position === index ? { aliment, grammes: event.target.value } : other)))}
                  className="form-field w-24 py-1.5"
                />
                <button type="button" aria-label={`Retirer ${name}`} onClick={() => setIngredients(ingredients.filter((other) => other.aliment !== aliment))} className="icon-btn">
                  <RemoveIcon />
                </button>
              </li>
            )
          })}
        </ul>
        <FoodPicker foods={foods} onPick={(food) => add(food.id, food.piece)} onCreate={setCreating} />
      </div>
      <label className="col-span-2">
        Préparation, une étape par ligne
        <textarea rows={5} value={etapes} onChange={(event) => setEtapes(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="col-span-2">
        Adresse d'une photo, ou de la page de la recette (facultatif)
        <input type="url" pattern="https://.*" maxLength={1000} placeholder="https://" value={image} onChange={(event) => setImage(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      {save.error && (
        <p role="alert" className="col-span-2 text-sm text-red-600">
          {save.error.message}
        </p>
      )}
      <div className="col-span-2 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={save.isPending || ingredients.length === 0} className="btn-primary px-4 py-2">
          Enregistrer
        </button>
      </div>
    </form>
  )
}
