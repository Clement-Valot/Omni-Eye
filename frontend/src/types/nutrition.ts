// frontend/src/types/nutrition.ts
export const FOOD_TYPES = [
  'Légume', 'Fruit', 'Viande', 'Poisson', 'Œuf', 'Produit laitier', 'Céréale', 'Légumineuse',
  'Fruit à coque', 'Matière grasse', 'Condiment', 'Snack', 'Boisson', 'Autre',
] as const
export type FoodType = (typeof FOOD_TYPES)[number]

export type MacroKey = 'kcal' | 'proteines' | 'glucides' | 'lipides' | 'fibres'
export type MicroKey =
  | 'vitamineA' | 'vitamineB9' | 'vitamineB12' | 'vitamineC' | 'vitamineD' | 'vitamineE' | 'vitamineK'
  | 'calcium' | 'fer' | 'magnesium' | 'potassium' | 'zinc' | 'omega3'
export type Intake = Record<MacroKey | MicroKey, number>

// Valeurs pour 100 g.
export interface FoodInput extends Record<MacroKey, number> {
  nom: string
  type: FoodType
  micros: Partial<Record<MicroKey, number>>
  prixKg: number | null
  piece: number | null // grammes
  saison: number[] // mois, vide : toute l'année
  conseille: boolean | null
  codeBarres: string | null
}
export interface Food extends FoodInput {
  id: string
}

export interface Ingredient {
  aliment: string
  grammes: number
}
export interface RecipeInput {
  nom: string
  description: string
  etapes: string[]
  image: string | null
  tempsMin: number
  batch: boolean
  personnes: number
  ingredients: Ingredient[]
}
export interface Recipe extends RecipeInput {
  id: string
  archivee: boolean
  apports: Intake // par personne
  cout: number | null // par personne
  cuisinee: number
  dernierJour: string | null
}

export type Moment = 'petit-dejeuner' | 'midi' | 'collation' | 'soir'
export interface FreeMeal {
  nom: string
  kcal: number | null
  proteines: number | null
  glucides: number | null
  lipides: number | null
}
export interface MealInput {
  recette: string | null
  libre: FreeMeal | null
  personnes: number
}
export interface Meal extends MealInput {
  id: string
  date: string
  moment: Moment
  choisi: boolean
}

export interface GroceryInput {
  manuel: boolean
  ajoute: number
  coche: number | null // grammes pris ; null : à prendre
}
export interface Grocery extends GroceryInput {
  semaine: string
  aliment: string
}

export interface NutritionProfile {
  sexe: 'homme' | 'femme' | null
  naissance: number | null
  taille: number | null
  poids: number | null
  objectif: 'seche' | 'maintien' | 'masse'
}
export interface NutritionNeeds {
  besoins: Intake
  poids: number
  depense: number
  source: 'montre' | 'estimation'
}

export interface Nutrition {
  aliments: Food[]
  recettes: Recipe[]
  repas: Meal[]
  courses: Grocery[]
  profil: NutritionProfile
  besoins: NutritionNeeds | null
}

export interface ScannedProduct {
  code: string
  nom: string
  marque: string | null
  nutriscore: string | null
  nova: number | null
  bio: boolean
  additifs: { code: string; risque: 'eleve' | 'modere' | null }[]
  note: number | null
  valeurs: Record<MacroKey | 'sucres' | 'sature' | 'sel', number | null>
}
